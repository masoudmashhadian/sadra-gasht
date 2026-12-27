package ir.modemyar.app

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.wifi.WifiManager
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

data class LanDevice(val ip: String, val name: String, val mac: String, val gateway: Boolean = false)

class MainActivity : Activity() {
    private val pool = Executors.newFixedThreadPool(40)
    private lateinit var root: LinearLayout
    private lateinit var status: TextView
    private lateinit var deviceArea: LinearLayout
    private lateinit var scanButton: Button
    private var gatewayIp: String? = null
    private var lastDevices: List<LanDevice> = emptyList()
    private var pendingReport: String = ""

    private val navy = Color.rgb(13, 28, 48)
    private val blue = Color.rgb(28, 111, 190)
    private val ink = Color.rgb(26, 43, 61)
    private val muted = Color.rgb(104, 122, 141)
    private val pale = Color.rgb(241, 246, 251)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = navy
        window.navigationBarColor = navy
        buildScreen()
        detectNetwork()
    }

    private fun buildScreen() {
        val scroll = ScrollView(this).apply { setBackgroundColor(pale) }
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(18), dp(18), dp(28))
        }
        scroll.addView(root)
        setContentView(scroll)

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(22), dp(20), dp(22))
            setBackgroundColor(navy)
        }
        header.addView(label("مودم‌یار", 27f, Color.WHITE, true))
        header.addView(label("مدیریت هوشمند شبکه خانگی", 14f, Color.rgb(193, 214, 235), false))
        header.addView(label("D-Link DSL-2750U  •  H/W V2  •  ME_1.16", 12f, Color.WHITE, true).apply {
            setPadding(0, dp(14), 0, 0)
        })
        root.addView(header, matchWrap())

        root.addView(sectionTitle("وضعیت اتصال"))
        val statusCard = card()
        status = label("در حال بررسی شبکه…", 15f, ink, true)
        statusCard.addView(status)
        root.addView(statusCard, matchWrap())

        root.addView(sectionTitle("دستگاه‌های متصل به شبکه"))
        scanButton = Button(this).apply {
            text = "اسکن خودکار شبکه"
            isAllCaps = false
            setTextColor(Color.WHITE)
            setBackgroundColor(blue)
            setOnClickListener { scanNetwork() }
        }
        root.addView(scanButton, matchWrap())

        deviceArea = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        root.addView(deviceArea, matchWrap())

        root.addView(sectionTitle("ابزارهای مودم"))
        val tools = card()
        tools.addView(actionButton("باز کردن پنل مودم") { openRouter() })
        tools.addView(actionButton("بررسی سلامت اتصال") { runDiagnostics() })
        tools.addView(actionButton("ذخیره گزارش دستگاه‌ها") { exportReport() })
        tools.addView(actionButton("مدیریت محدودیت‌ها و فیلتر MAC") {
            AlertDialog.Builder(this)
                .setTitle("نیازمند بررسی فریمور")
                .setMessage("برای اعمال قطع اینترنت، سهمیه و زمان‌بندی واقعی باید رابط مدیریتی ME_1.16 و روش احراز هویت آن شناسایی و آزمایش شود. این نسخه هنوز فرمانی به مودم ارسال نمی‌کند.")
                .setPositiveButton("متوجه شدم", null).show()
        })
        root.addView(tools, matchWrap())

        root.addView(label("امنیت: رمز مودم در برنامه ذخیره نمی‌شود. هیچ تغییری در تنظیمات مودم بدون تأیید شما انجام نمی‌شود.", 12f, muted, false).apply {
            setPadding(dp(4), dp(14), dp(4), 0)
        })
        root.addView(label("نسخه 1.0.0 • اسکن شبکه محلی ممکن است بسته به تنظیمات اندروید یا مودم، همه دستگاه‌ها را پیدا نکند.", 11f, muted, false).apply {
            setPadding(dp(4), dp(8), dp(4), 0)
        })
    }

    private fun detectNetwork() {
        val info = try {
            val wm = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
            wm.dhcpInfo
        } catch (_: Exception) { null }

        gatewayIp = info?.let { intToIp(it.gateway) }
        val localIp = info?.let { intToIp(it.ipAddress) } ?: "نامشخص"
        val gateway = gatewayIp ?: "نامشخص"
        status.text = "IP گوشی: $localIp\nدروازه شبکه: $gateway\nمودم هدف: D-Link DSL-2750U"
        if (gatewayIp == null || localIp == "0.0.0.0" || localIp == "نامشخص") {
            status.text = "اتصال Wi‑Fi یا اطلاعات شبکه در دسترس نیست. به وای‌فای مودم وصل شو و دوباره اسکن کن."
        }
    }

    private fun scanNetwork() {
        detectNetwork()
        val gw = gatewayIp
        if (gw == null) {
            Toast.makeText(this, "ابتدا به وای‌فای مودم وصل شو.", Toast.LENGTH_LONG).show()
            return
        }
        scanButton.isEnabled = false
        scanButton.text = "در حال اسکن شبکه…"
        deviceArea.removeAllViews()
        deviceArea.addView(label("در حال شناسایی دستگاه‌های پاسخ‌گو؛ چند لحظه صبر کن…", 13f, muted, false))
        Thread {
            val found = java.util.Collections.synchronizedList(mutableListOf<LanDevice>())
            val parts = gw.split(".")
            if (parts.size != 4) {
                runOnUiThread { finishScan(emptyList()) }
                return@Thread
            }
            val prefix = parts.take(3).joinToString(".")
            val jobs = (1..254).map { host ->
                pool.submit {
                    val ip = "$prefix.$host"
                    val isGateway = ip == gw
                    val reachable = isGateway || isHostResponding(ip)
                    if (reachable) {
                        val mac = readMac(ip)
                        val name = try {
                            InetAddress.getByName(ip).canonicalHostName.takeIf { it != ip } ?: "دستگاه شبکه"
                        } catch (_: Exception) { "دستگاه شبکه" }
                        found.add(LanDevice(ip, name, mac, isGateway))
                    }
                }
            }
            jobs.forEach { try { it.get() } catch (_: Exception) {} }
            val result = found.distinctBy { it.ip }.sortedBy { it.ip.substringAfterLast(".").toIntOrNull() ?: 0 }
            runOnUiThread { finishScan(result) }
        }.start()
    }

    private fun isHostResponding(ip: String): Boolean {
        try {
            if (InetAddress.getByName(ip).isReachable(180)) return true
        } catch (_: Exception) {}
        for (port in intArrayOf(80, 443, 22, 8080)) {
            try {
                Socket().use { it.connect(InetSocketAddress(ip, port), 130) }
                return true
            } catch (_: Exception) {}
        }
        return false
    }

    private fun readMac(ip: String): String {
        return try {
            val line = java.io.File("/proc/net/arp").readLines().firstOrNull {
                it.trim().startsWith("$ip ")
            }
            val mac = line?.trim()?.split(Regex("\\s+"))?.getOrNull(3)
            if (mac.isNullOrBlank() || mac == "00:00:00:00:00:00") "در دسترس نیست" else mac.uppercase(Locale.US)
        } catch (_: Exception) { "در دسترس نیست" }
    }

    private fun finishScan(devices: List<LanDevice>) {
        lastDevices = devices
        deviceArea.removeAllViews()
        scanButton.isEnabled = true
        scanButton.text = "اسکن دوباره"
        if (devices.isEmpty()) {
            deviceArea.addView(label("دستگاه قابل شناسایی پیدا نشد. ممکن است مودم پاسخ اسکن را مسدود کرده باشد.", 13f, muted, false))
            return
        }
        deviceArea.addView(label("${devices.size} دستگاه پاسخ‌گو پیدا شد", 14f, blue, true))
        devices.forEachIndexed { index, d ->
            val item = card()
            item.addView(label(if (d.gateway) "مودم / دروازه شبکه" else "دستگاه ${index + 1}", 14f, ink, true))
            item.addView(label("IP: ${d.ip}", 13f, ink, false))
            item.addView(label("نام: ${d.name}", 13f, muted, false))
            item.addView(label("MAC: ${d.mac}", 12f, muted, false))
            if (!d.gateway) {
                item.addView(actionButton("جزئیات و وضعیت کنترل") {
                    AlertDialog.Builder(this)
                        .setTitle("کنترل دستگاه")
                        .setMessage("این دستگاه در شبکه پاسخ می‌دهد. قطع اینترنت، سهمیه و زمان‌بندی فقط در صورت پشتیبانی رابط مدیریتی مودم قابل اجراست؛ هنوز هیچ تغییری اعمال نشده است.")
                        .setPositiveButton("باشه", null).show()
                })
            }
            deviceArea.addView(item, matchWrap())
        }
    }

    private fun runDiagnostics() {
        val gw = gatewayIp
        if (gw == null) {
            Toast.makeText(this, "دروازه شبکه شناسایی نشده است.", Toast.LENGTH_LONG).show()
            return
        }
        Thread {
            val ping = try { InetAddress.getByName(gw).isReachable(1200) } catch (_: Exception) { false }
            val http = portOpen(gw, 80)
            val https = portOpen(gw, 443)
            runOnUiThread {
                AlertDialog.Builder(this)
                    .setTitle("گزارش عیب‌یابی")
                    .setMessage("دروازه: $gw\nپاسخ ICMP: ${if (ping) "دارد" else "ندارد یا مسدود است"}\nپنل HTTP: ${if (http) "در دسترس" else "پاسخ نداد"}\nپنل HTTPS: ${if (https) "در دسترس" else "پاسخ نداد"}\n\nعدم پاسخ به Ping الزاماً به معنی خرابی مودم نیست.")
                    .setPositiveButton("باشه", null).show()
            }
        }.start()
    }

    private fun portOpen(host: String, port: Int): Boolean = try {
        Socket().use { it.connect(InetSocketAddress(host, port), 500) }
        true
    } catch (_: Exception) { false }

    private fun openRouter() {
        val url = "http://" + (gatewayIp ?: "192.168.1.1")
        try { startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url))) }
        catch (_: Exception) { Toast.makeText(this, "مرورگری برای باز کردن پنل پیدا نشد.", Toast.LENGTH_LONG).show() }
    }

    private fun exportReport() {
        val stamp = SimpleDateFormat("yyyyMMdd-HHmm", Locale.US).format(Date())
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "text/plain"
            putExtra(Intent.EXTRA_TITLE, "ModemYar-report-$stamp.txt")
        }
        pendingReport = buildString {
            appendLine("ModemYar report")
            appendLine("Router: D-Link DSL-2750U H/W V2 F/W ME_1.16")
            appendLine("Gateway: ${gatewayIp ?: "unknown"}")
            appendLine("Created: $stamp")
            appendLine("Discovered responding hosts: ${lastDevices.size}")
            lastDevices.forEach { appendLine("${it.ip}\t${it.mac}\t${it.name}") }
            appendLine()
            appendLine("Note: this is a local network inventory, not a router configuration backup.")
        }
        startActivityForResult(intent, 701)
    }

    @Deprecated("Deprecated Android callback kept for broad device compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == 701 && resultCode == Activity.RESULT_OK) {
            data?.data?.let { uri ->
                try {
                    contentResolver.openOutputStream(uri)?.bufferedWriter()?.use { it.write(pendingReport) }
                    Toast.makeText(this, "گزارش ذخیره شد.", Toast.LENGTH_LONG).show()
                } catch (_: Exception) {
                    Toast.makeText(this, "ذخیره گزارش ناموفق بود.", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun actionButton(title: String, action: () -> Unit) = Button(this).apply {
        text = title
        isAllCaps = false
        setTextColor(blue)
        setBackgroundColor(Color.rgb(235, 243, 251))
        setOnClickListener { action() }
    }

    private fun sectionTitle(title: String) = label(title, 17f, ink, true).apply {
        setPadding(dp(2), dp(20), dp(2), dp(9))
    }

    private fun card() = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(16), dp(14), dp(16), dp(14))
        setBackgroundColor(Color.WHITE)
        elevation = dp(2).toFloat()
    }

    private fun label(text: String, size: Float, color: Int, bold: Boolean) = TextView(this).apply {
        this.text = text
        textSize = size
        setTextColor(color)
        gravity = Gravity.RIGHT
        textDirection = View.TEXT_DIRECTION_RTL
        if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
        setPadding(0, dp(3), 0, dp(3))
    }

    private fun matchWrap() = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { bottomMargin = dp(10) }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun intToIp(value: Int): String =
        (value and 0xFF).toString() + "." +
        (value shr 8 and 0xFF) + "." +
        (value shr 16 and 0xFF) + "." +
        (value shr 24 and 0xFF)
}
