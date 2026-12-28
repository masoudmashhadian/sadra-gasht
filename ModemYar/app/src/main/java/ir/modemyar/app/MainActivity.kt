package ir.modemyar.app

import android.annotation.SuppressLint
import android.app.Activity
import java.net.URL
import java.net.HttpURLConnection
import org.json.JSONTokener
import android.webkit.HttpAuthHandler
import android.webkit.CookieManager
import android.util.Base64
import android.text.InputType
import android.app.AlertDialog
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val io = Executors.newCachedThreadPool()
    private val main = Handler(Looper.getMainLooper())
    private val prefs by lazy { getSharedPreferences("devices", MODE_PRIVATE) }

    private lateinit var content: FrameLayout
    private val pages = ArrayList<View>()
    private val tabs = ArrayList<TextView>()
    private var current = 0

    private lateinit var netText: TextView
    private lateinit var internetText: TextView
    private lateinit var graph: LatencyGraph
    private lateinit var deviceList: LinearLayout
    private lateinit var scanButton: TextView
    private lateinit var progress: ProgressBar
    private lateinit var toolResult: TextView
    private var web: WebView? = null
    private lateinit var webHolder: FrameLayout

    private var devices: List<Device> = emptyList()
    private var scanning = false
    private var sampling = false
    private var auth: String? = null
    private var pending = ByteArray(0)
    private val captured = StringBuilder()
    private var captureCount = 0

    private val monitor = object : Runnable {
        override fun run() {
            refreshStatus()
            main.postDelayed(this, 2000)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Ui.BG
        window.navigationBarColor = Ui.BG

        val root = Ui.column(this).apply {
            setBackgroundColor(Ui.BG)
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        root.setOnApplyWindowInsetsListener { view, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime())
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            } else {
                @Suppress("DEPRECATION")
                view.setPadding(
                    insets.systemWindowInsetLeft, insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight, insets.systemWindowInsetBottom
                )
            }
            insets
        }

        content = FrameLayout(this)
        root.addView(content, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        pages.add(homePage())
        pages.add(devicesPage())
        pages.add(toolsPage())
        pages.add(panelPage())
        pages.forEach { content.addView(it) }

        val bar = LinearLayout(this).apply { setBackgroundColor(Ui.CARD) }
        listOf("◉\nوضعیت", "▦\nدستگاه‌ها", "✦\nابزارها", "⚙\nپنل مودم").forEachIndexed { i, title ->
            val tab = Ui.label(this, title, 12f, Ui.MUTED, true).apply {
                gravity = Gravity.CENTER
                textAlignment = View.TEXT_ALIGNMENT_GRAVITY
                setPadding(0, Ui.dp(context, 10), 0, Ui.dp(context, 10))
                setOnClickListener { show(i) }
            }
            tabs.add(tab)
            bar.addView(tab, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        }
        root.addView(bar)
        setContentView(root)
        show(0)
    }

    override fun onResume() { super.onResume(); main.post(monitor) }
    override fun onPause() { main.removeCallbacks(monitor); super.onPause() }
    override fun onDestroy() {
        io.shutdownNow()
        web?.destroy()
        super.onDestroy()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        val w = web
        when {
            current == 3 && w != null && w.canGoBack() -> w.goBack()
            current != 0 -> show(0)
            else -> @Suppress("DEPRECATION") super.onBackPressed()
        }
    }

    private fun show(index: Int) {
        current = index
        pages.forEachIndexed { i, p -> p.visibility = if (i == index) View.VISIBLE else View.GONE }
        tabs.forEachIndexed { i, t -> t.setTextColor(if (i == index) Ui.ACCENT else Ui.MUTED) }
        if (index == 3 && web == null) openPanel()
    }

    private fun page(title: String, subtitle: String, build: (LinearLayout) -> Unit): View {
        val column = Ui.column(this).apply {
            val p = Ui.dp(context, 16)
            setPadding(p, p, p, p)
        }
        column.addView(Ui.label(this, title, 26f, Ui.TEXT, true))
        column.addView(Ui.label(this, subtitle, 13f, Ui.MUTED).apply {
            setPadding(0, 0, 0, Ui.dp(context, 14))
        })
        build(column)
        return ScrollView(this).apply { addView(column) }
    }

    private fun homePage() = page("مودم‌یار", "D-Link DSL-2750U و شبکه خانگی") { c ->
        val statusCard = Ui.card(this)
        internetText = Ui.label(this, "در حال بررسی…", 20f, Ui.MUTED, true)
        statusCard.addView(internetText)
        graph = LatencyGraph(this)
        statusCard.addView(graph, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(this, 130)))
        statusCard.addView(Ui.label(this, "تأخیر زنده تا اینترنت (نقطه قرمز = بدون پاسخ)", 11f, Ui.MUTED))
        c.addView(statusCard)
        val netCard = Ui.card(this)
        netText = Ui.label(this, "", 14f)
        netCard.addView(netText)
        c.addView(netCard)
        c.addView(Ui.button(this, "اسکن دستگاه‌های شبکه", true) { show(1); scan() })
    }

    private fun refreshStatus() {
        val info = Net.info(this)
        if (info == null) {
            netText.text = "به Wi‑Fi وصل نیستی."
            internetText.text = "وای‌فای مودم را وصل کن"
            internetText.setTextColor(Ui.WARN)
            return
        }
        val signal = info.signalDbm?.let {
            val quality = if (it >= -55) "عالی" else if (it >= -67) "خوب" else if (it >= -75) "متوسط" else "ضعیف"
            "$quality ($it dBm)"
        } ?: "نامشخص"
        netText.text = "سیگنال: $signal\nسرعت لینک: ${info.linkMbps?.let { "$it Mbps" } ?: "نامشخص"}\n" +
            "IP گوشی: ${ltr(info.localIp)}\nمودم: ${ltr(info.gateway)}\nDNS: ${ltr(info.dns.joinToString(" , "))}"
        if (sampling || current != 0) return
        sampling = true
        background({ Net.tcpLatency("1.1.1.1", 443) ?: Net.tcpLatency("8.8.8.8", 53) }) { ms ->
            sampling = false
            graph.add(ms)
            internetText.text = if (ms == null) "اینترنت پاسخ نمی‌دهد" else "اینترنت وصل است • $ms ms"
            internetText.setTextColor(if (ms == null) Ui.BAD else if (ms < 200) Ui.GOOD else Ui.WARN)
        }
    }

    private fun devicesPage() = page("دستگاه‌ها", "روی هر دستگاه بزن تا نام‌گذاری و بررسی‌اش کنی") { c ->
        scanButton = Ui.button(this, "شروع اسکن", true) { scan() }
        c.addView(scanButton)
        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply { visibility = View.GONE }
        c.addView(progress)
        deviceList = Ui.column(this)
        c.addView(deviceList)
    }

    private fun scan() {
        if (scanning) return
        if (Net.vpnActive(this)) {
            return message("VPN روشن است", "با VPN روشن، اسکن دستگاه‌های خیالی نشان می‌دهد. VPN را خاموش کن و دوباره اسکن کن.")
        }
        devices = emptyList()
        deviceList.removeAllViews()
        val info = Net.info(this) ?: return toast("اول به وای‌فای مودم وصل شو.")
        scanning = true
        scanButton.isEnabled = false
        scanButton.text = "در حال اسکن…"
        progress.progress = 0
        progress.visibility = View.VISIBLE
        background({ Net.scan(info) { p -> main.post { progress.progress = p } } }) { result ->
            scanning = false
            devices = result
            scanButton.isEnabled = true
            scanButton.text = "اسکن دوباره"
            progress.visibility = View.GONE
            renderDevices()
            // اولین اسکن هر شبکه، دستگاه‌های موجود را «آشنا» ثبت می‌کند
            if (!prefs.getBoolean("seeded", false)) {
                prefs.edit().putBoolean("seeded", true).apply()
                result.forEach { prefs.edit().putBoolean("known_${it.ip}", true).apply() }
                renderDevices()
            }
        }
    }

    private fun displayName(d: Device): String = prefs.getString("name_${d.ip}", null)
        ?: if (d.isGateway) "مودم" else if (d.isSelf) "همین گوشی" else d.name ?: guessType(d)

    private fun guessType(d: Device) = when {
        d.ports.size >= 6 -> "دستگاه ناشناس"
        9100 in d.ports -> "پرینتر"
        554 in d.ports -> "دوربین مداربسته"
        62078 in d.ports -> "آیفون / آیپد"
        445 in d.ports -> "کامپیوتر"
        else -> "دستگاه ناشناس"
    }

    private fun renderDevices() {
        deviceList.removeAllViews()
        deviceList.addView(Ui.label(this, "${devices.size} دستگاه پیدا شد", 14f, Ui.ACCENT, true))
        devices.forEach { d ->
            val card = Ui.card(this)
            card.addView(Ui.label(this, displayName(d), 16f, Ui.TEXT, true))
            card.addView(Ui.label(this, ltr(d.ip), 13f, Ui.MUTED))
            if (prefs.getBoolean("seeded", false) && !d.isSelf && !d.isGateway && !prefs.getBoolean("known_${d.ip}", false)) {
                card.addView(Ui.label(this, "⚠ دستگاه جدید", 13f, Ui.WARN, true))
            }
            card.setOnClickListener { deviceMenu(d) }
            deviceList.addView(card)
        }
    }

    private fun deviceMenu(d: Device) {
        val items = arrayOf("تغییر نام", "علامت‌گذاری به‌عنوان آشنا", "بررسی درگاه‌های باز", "تست پینگ")
        AlertDialog.Builder(this).setTitle(displayName(d)).setItems(items) { _, which ->
            when (which) {
                0 -> rename(d)
                1 -> { prefs.edit().putBoolean("known_${d.ip}", true).apply(); renderDevices() }
                2 -> {
                    toast("در حال بررسی…")
                    background({ Net.openPorts(d.ip) }) { ports ->
                        message("درگاه‌های باز", if (ports.isEmpty()) "درگاه رایجی باز نیست."
                        else ports.joinToString("\n") { "${ltr(it.toString())}  ${Net.COMMON_PORTS[it]}" })
                    }
                }
                3 -> background({ (1..4).map { Net.tcpLatency(d.ip, 80, 1000) } }) { r ->
                    val ok = r.filterNotNull()
                    message("پینگ TCP", if (ok.isEmpty()) "پاسخی نیامد."
                    else "پاسخ: ${ok.size} از 4\nمیانگین: ${ok.average().toInt()} ms")
                }
            }
        }.show()
    }

    private fun rename(d: Device) {
        val input = EditText(this).apply { setText(displayName(d)); setSingleLine() }
        AlertDialog.Builder(this).setTitle("نام دستگاه").setView(input)
            .setPositiveButton("ذخیره") { _, _ ->
                val name = input.text.toString().trim()
                prefs.edit().apply {
                    if (name.isEmpty()) remove("name_${d.ip}") else putString("name_${d.ip}", name)
                }.apply()
                renderDevices()
            }
            .setNegativeButton("انصراف", null).show()
    }

    private fun toolsPage() = page("ابزارها", "عیب‌یابی و امنیت") { c ->
        c.addView(Ui.button(this, "تست سرعت دانلود (حدود ۱۰ مگابایت)") {
            run("در حال دانلود آزمایشی…") {
                Net.downloadSpeed()?.let { String.format(Locale.US, "سرعت دانلود: %.1f Mbps", it) }
                    ?: "تست ناموفق بود؛ سرور تست در دسترس نیست یا اینترنت قطع است."
            }
        })
        c.addView(Ui.button(this, "پیدا کردن سریع‌ترین DNS") {
            run("در حال سنجش DNSها…") {
                val servers = listOf(
                    "Cloudflare" to "1.1.1.1", "Google" to "8.8.8.8", "Quad9" to "9.9.9.9",
                    "OpenDNS" to "208.67.222.222", "شکن" to "178.22.122.100", "403" to "10.202.10.202"
                )
                servers.map { Triple(it.first, it.second, Net.dnsLatency(it.second)) }
                    .sortedBy { it.third ?: Long.MAX_VALUE }
                    .joinToString("\n") { "${it.first}  ${ltr(it.second)}  ${it.third?.let { ms -> "$ms ms" } ?: "بدون پاسخ"}" }
            }
        })
        c.addView(Ui.button(this, "بررسی امنیت مودم") {
            val gw = Net.info(this)?.gateway ?: return@button toast("به وای‌فای وصل نیستی.")
            run("در حال بررسی مودم…") {
                val open = Net.openPorts(gw)
                val notes = ArrayList<String>()
                if (23 in open) notes.add("⚠ Telnet باز است؛ اگر لازم نداری خاموشش کن.")
                if (21 in open) notes.add("⚠ FTP باز است.")
                if (7547 in open) notes.add("⚠ درگاه TR-069 از شبکه داخلی باز است.")
                if (80 in open && 443 !in open) notes.add("• پنل مودم فقط HTTP است؛ روی وای‌فای عمومی وارد آن نشو.")
                notes.add("• رمز پیش‌فرض admin را عوض کن، WPS را خاموش و WPA2 را فعال کن.")
                "درگاه‌های باز: ${ltr(open.joinToString(", "))}\n\n" + notes.joinToString("\n")
            }
        })
        c.addView(Ui.button(this, "ذخیره گزارش دستگاه‌ها") { exportReport() })
        val card = Ui.card(this)
        toolResult = Ui.label(this, "نتیجه اینجا نمایش داده می‌شود.", 14f, Ui.MUTED)
        toolResult.setTextIsSelectable(true)
        card.addView(toolResult)
        c.addView(card)
    }

    private fun run(waiting: String, work: () -> String) {
        toolResult.text = waiting
        background(work) { toolResult.text = it; toolResult.setTextColor(Ui.TEXT) }
    }

    private fun panelPage(): View {
        val column = Ui.column(this)
        column.addView(Ui.button(this, "بارگذاری دوباره پنل مودم") { openPanel() })
        column.addView(Ui.button(this, "ثبت ساختار این صفحه") { capturePage() })
        column.addView(Ui.button(this, "ذخیره فایل صفحه‌های ثبت‌شده") { saveCapture() })
        webHolder = FrameLayout(this)
        column.addView(webHolder, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        return column
    }

    /** پنل خود مودم داخل برنامه؛ مسدودسازی MAC و تنظیمات از همین‌جا انجام می‌شود. */
    @SuppressLint("SetJavaScriptEnabled")
    private fun openPanel() {
        val gateway = Net.info(this)?.gateway ?: return toast("به وای‌فای مودم وصل نیستی.")
        val view = web ?: WebView(this).also { w ->
            w.settings.javaScriptEnabled = true
            w.settings.domStorageEnabled = true
            w.settings.builtInZoomControls = true
            w.settings.displayZoomControls = false
            w.settings.useWideViewPort = true
            w.settings.loadWithOverviewMode = true
            w.webViewClient = object : WebViewClient() {
                override fun onReceivedHttpAuthRequest(v: WebView, handler: HttpAuthHandler, host: String, realm: String) {
                    askLogin(handler)
                }
            }
            w.setDownloadListener { url, _, _, _, _ -> downloadBackup(url) }
            webHolder.addView(w)
            web = w
        }
        view.loadUrl("http://$gateway/")
    }

    private fun askLogin(handler: HttpAuthHandler) {
        val box = Ui.column(this)
        val user = EditText(this).apply { hint = "نام کاربری"; setSingleLine() }
        val pass = EditText(this).apply {
            hint = "رمز"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
        box.addView(user)
        box.addView(pass)
        AlertDialog.Builder(this).setTitle("ورود به مودم").setView(box).setCancelable(false)
            .setPositiveButton("ورود") { _, _ ->
                auth = "Basic " + Base64.encodeToString("${user.text}:${pass.text}".toByteArray(), Base64.NO_WRAP)
                handler.proceed(user.text.toString(), pass.text.toString())
            }
            .setNegativeButton("انصراف") { _, _ -> handler.cancel() }.show()
    }

    /** فایل پشتیبانی که خود پنل مودم می‌دهد را دانلود و ذخیره می‌کند. */
    private fun downloadBackup(url: String) {
        val cookie = CookieManager.getInstance().getCookie(url)
        val login = auth
        background({
            try {
                val c = URL(url).openConnection() as HttpURLConnection
                c.connectTimeout = 5000
                c.readTimeout = 10000
                cookie?.let { c.setRequestProperty("Cookie", it) }
                login?.let { c.setRequestProperty("Authorization", it) }
                if (c.responseCode == 200) c.inputStream.use { it.readBytes() } else ByteArray(0)
            } catch (_: Exception) { ByteArray(0) }
        }) { bytes ->
            if (bytes.isEmpty()) toast("دانلود پشتیبان ناموفق بود.") else save("modem-backup.conf", bytes)
        }
    }

    private fun capturePage() {
        val view = web ?: return toast("اول پنل مودم را باز کن.")
        val script = "(function f(w){var s='';try{s='\\n<!-- PAGE '+w.location.pathname+' -->\\n'+" +
            "w.document.documentElement.outerHTML}catch(e){}" +
            "for(var i=0;i<w.frames.length;i++){s+=f(w.frames[i])}return s})(window)"
        view.evaluateJavascript(script) { json ->
            val html = try { JSONTokener(json).nextValue() as String } catch (_: Exception) { "" }
            if (html.isBlank()) return@evaluateJavascript toast("چیزی ثبت نشد.")
            captured.append(Redactor.clean(html))
            captureCount++
            toast("ثبت شد ($captureCount صفحه)")
        }
    }

    private fun saveCapture() {
        if (captureCount == 0) return toast("هنوز صفحه‌ای ثبت نکرده‌ای.")
        save("modem-pages.txt", captured.toString().toByteArray())
    }

    private fun save(name: String, bytes: ByteArray) {
        pending = bytes
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "application/octet-stream"
            putExtra(Intent.EXTRA_TITLE, name)
        }
        @Suppress("DEPRECATION")
        startActivityForResult(intent, 702)
    }

    private fun exportReport() {
        if (devices.isEmpty()) return toast("اول دستگاه‌ها را اسکن کن.")
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "text/plain"
            val stamp = SimpleDateFormat("yyyyMMdd-HHmm", Locale.US).format(Date())
            putExtra(Intent.EXTRA_TITLE, "ModemYar-$stamp.txt")
        }
        @Suppress("DEPRECATION")
        startActivityForResult(intent, 701)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
        val uri = data?.data
        if (resultCode != RESULT_OK || uri == null) return
        if (requestCode == 702) {
            try {
                contentResolver.openOutputStream(uri)?.use { it.write(pending) }
                toast("فایل ذخیره شد.")
            } catch (_: Exception) { toast("ذخیره ناموفق بود.") }
            return
        }
        if (requestCode != 701) return
        try {
            contentResolver.openOutputStream(uri)?.bufferedWriter()?.use { out ->
                devices.forEach { out.write("${it.ip}\t${displayName(it)}\t${it.ports.joinToString(",")}\n") }
            }
            toast("گزارش ذخیره شد.")
        } catch (_: Exception) { toast("ذخیره ناموفق بود.") }
    }

    private fun <T> background(work: () -> T, done: (T) -> Unit) {
        io.execute {
            val result = try { work() } catch (_: Exception) { return@execute }
            main.post { if (!isDestroyed) done(result) }
        }
    }

    /** نشانی‌های IP را داخل متن فارسی چپ‌به‌راست نگه می‌دارد. */
    private fun ltr(value: String) = "\u2066$value\u2069"

    private fun message(title: String, body: String) {
        AlertDialog.Builder(this).setTitle(title).setMessage(body).setPositiveButton("باشه", null).show()
    }

    private fun toast(value: String) = Toast.makeText(this, value, Toast.LENGTH_LONG).show()
}
