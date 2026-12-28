package ir.modemyar.app

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiManager
import java.io.ByteArrayOutputStream
import java.net.ConnectException
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import kotlin.random.Random

data class NetInfo(
    val localIp: String,
    val gateway: String,
    val prefixLength: Int,
    val dns: List<String>,
    val signalDbm: Int?,
    val linkMbps: Int?
)

data class Device(
    val ip: String,
    val name: String?,
    val ports: List<Int>,
    val isGateway: Boolean,
    val isSelf: Boolean
)

object Net {
    val COMMON_PORTS = linkedMapOf(
        21 to "FTP", 22 to "SSH", 23 to "Telnet", 53 to "DNS", 80 to "HTTP", 139 to "NetBIOS",
        443 to "HTTPS", 445 to "اشتراک فایل", 554 to "دوربین RTSP", 631 to "پرینتر", 3389 to "ریموت دسکتاپ",
        5000 to "UPnP", 7547 to "TR-069", 8008 to "Cast", 8080 to "HTTP-Alt", 9100 to "پرینتر", 62078 to "آیفون/آیپد"
    )

    fun vpnActive(context: Context): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        @Suppress("DEPRECATION")
        return cm.allNetworks.any { cm.getNetworkCapabilities(it)?.hasTransport(NetworkCapabilities.TRANSPORT_VPN) == true }
    }

    /** اطلاعات شبکه Wi-Fi فعال؛ اگر Wi-Fi وصل نباشد null برمی‌گرداند (حتی با VPN روشن). */
    @Suppress("DEPRECATION")
    fun info(context: Context): NetInfo? {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        for (network in cm.allNetworks) {
            val caps = cm.getNetworkCapabilities(network) ?: continue
            if (!caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) continue
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) continue
            val link = cm.getLinkProperties(network) ?: continue
            val address = link.linkAddresses.firstOrNull { it.address is Inet4Address } ?: continue
            val gateway = link.routes.firstOrNull {
                it.isDefaultRoute && it.gateway is Inet4Address
            }?.gateway?.hostAddress ?: continue
            val wifi = try {
                (context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager).connectionInfo
            } catch (_: Exception) { null }
            return NetInfo(
                localIp = address.address.hostAddress ?: continue,
                gateway = gateway,
                prefixLength = address.prefixLength,
                dns = link.dnsServers.mapNotNull { it.hostAddress },
                signalDbm = wifi?.rssi?.takeIf { it > -127 },
                linkMbps = wifi?.linkSpeed?.takeIf { it > 0 }
            )
        }
        return null
    }

    /** زمان اتصال TCP به میلی‌ثانیه. رد شدن اتصال هم یعنی میزبان پاسخ داده است. */
    fun tcpLatency(host: String, port: Int, timeout: Int = 1500): Long? {
        val start = System.nanoTime()
        fun elapsed() = (System.nanoTime() - start) / 1_000_000
        return try {
            Socket().use { it.connect(InetSocketAddress(host, port), timeout) }
            elapsed()
        } catch (e: ConnectException) {
            if (e.message?.contains("ECONNREFUSED") == true) elapsed() else null
        } catch (_: Exception) { null }
    }

    fun portOpen(host: String, port: Int, timeout: Int = 400): Boolean = try {
        Socket().use { it.connect(InetSocketAddress(host, port), timeout) }
        true
    } catch (_: Exception) { false }

    fun openPorts(host: String): List<Int> {
        val pool = Executors.newFixedThreadPool(COMMON_PORTS.size)
        return try {
            COMMON_PORTS.keys.map { port -> port to pool.submit<Boolean> { portOpen(host, port, 600) } }
                .filter { it.second.get() }.map { it.first }
        } finally { pool.shutdown() }
    }

    private fun alive(ip: String): Boolean {
        try { if (InetAddress.getByName(ip).isReachable(350)) return true } catch (_: Exception) {}
        return intArrayOf(80, 443, 445, 62078, 8080, 53).any { tcpLatency(ip, it, 250) != null }
    }

    /** اسکن محدوده /24 اطراف IP گوشی. */
    fun scan(info: NetInfo, onProgress: (Int) -> Unit): List<Device> {
        val prefix = info.localIp.substringBeforeLast('.')
        val pool = Executors.newFixedThreadPool(48)
        val done = AtomicInteger()
        val found = ConcurrentHashMap<String, Device>()
        val ssdp = ConcurrentHashMap<String, String>()
        val ssdpThread = Thread { discoverSsdp(ssdp) }.apply { start() }
        try {
            (1..254).map { host ->
                pool.submit {
                    val ip = "$prefix.$host"
                    val self = ip == info.localIp
                    val gateway = ip == info.gateway
                    if (self || gateway || alive(ip)) {
                        val name = netbiosName(ip) ?: reverseName(ip)
                        val ports = listOf(22, 23, 80, 443, 445, 554, 9100, 62078).filter { portOpen(ip, it, 300) }
                        found[ip] = Device(ip, name, ports, gateway, self)
                    }
                    onProgress(done.incrementAndGet() * 100 / 254)
                }
            }.forEach { try { it.get() } catch (_: Exception) {} }
        } finally { pool.shutdown() }
        ssdpThread.join()
        // دستگاه‌هایی که فقط به SSDP جواب می‌دهند
        ssdp.keys.filter { it.startsWith("$prefix.") && !found.containsKey(it) }.forEach {
            found[it] = Device(it, null, emptyList(), false, false)
        }
        return found.values.map { if (it.name == null) it.copy(name = ssdp[it.ip]) else it }
            .sortedBy { it.ip.substringAfterLast('.').toInt() }
    }

    private fun reverseName(ip: String): String? = try {
        InetAddress.getByName(ip).canonicalHostName.takeIf { it != ip }
    } catch (_: Exception) { null }

    private fun netbiosName(ip: String): String? = try {
        // پرس‌وجوی NBSTAT برای نام «*»
        val query = byteArrayOf(0x13, 0x37, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0x20, 0x43, 0x4B) +
            ByteArray(30) { 0x41 } + byteArrayOf(0, 0, 0x21, 0, 1)
        DatagramSocket().use { socket ->
            socket.soTimeout = 300
            socket.send(DatagramPacket(query, query.size, InetAddress.getByName(ip), 137))
            val buffer = ByteArray(1024)
            val packet = DatagramPacket(buffer, buffer.size)
            socket.receive(packet)
            if (packet.length < 75 || buffer[56].toInt() == 0) null
            else String(buffer, 57, 15, Charsets.US_ASCII).trim().takeIf { it.isNotEmpty() }
        }
    } catch (_: Exception) { null }

    private fun discoverSsdp(out: MutableMap<String, String>) {
        try {
            DatagramSocket().use { socket ->
                socket.soTimeout = 500
                val request = ("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\n" +
                    "MAN: \"ssdp:discover\"\r\nMX: 2\r\nST: ssdp:all\r\n\r\n").toByteArray()
                socket.send(DatagramPacket(request, request.size, InetAddress.getByName("239.255.255.250"), 1900))
                val end = System.currentTimeMillis() + 3000
                while (System.currentTimeMillis() < end) {
                    try {
                        val packet = DatagramPacket(ByteArray(2048), 2048)
                        socket.receive(packet)
                        val server = String(packet.data, 0, packet.length).lines()
                            .firstOrNull { it.startsWith("SERVER:", ignoreCase = true) }
                            ?.substringAfter(':')?.trim()?.take(60)
                        val ip = packet.address.hostAddress ?: continue
                        if (server != null) out[ip] = server
                    } catch (_: java.net.SocketTimeoutException) {}
                }
            }
        } catch (_: Exception) {}
    }

    /** زمان پاسخ یک DNS سرور برای google.com به میلی‌ثانیه. */
    fun dnsLatency(server: String): Long? = try {
        val id = Random.nextInt(65535)
        val out = ByteArrayOutputStream()
        out.write(byteArrayOf((id shr 8).toByte(), id.toByte(), 1, 0, 0, 1, 0, 0, 0, 0, 0, 0))
        "google.com".split('.').forEach { out.write(it.length); out.write(it.toByteArray()) }
        out.write(byteArrayOf(0, 0, 1, 0, 1))
        val query = out.toByteArray()
        DatagramSocket().use { socket ->
            socket.soTimeout = 2000
            val start = System.nanoTime()
            socket.send(DatagramPacket(query, query.size, InetAddress.getByName(server), 53))
            val packet = DatagramPacket(ByteArray(512), 512)
            socket.receive(packet)
            (System.nanoTime() - start) / 1_000_000
        }
    } catch (_: Exception) { null }

    /** سرعت دانلود به مگابیت بر ثانیه (حدود ۱۰ مگابایت مصرف می‌کند). */
    fun downloadSpeed(): Double? = try {
        val connection = URL("https://speed.cloudflare.com/__down?bytes=10000000").openConnection() as HttpURLConnection
        connection.connectTimeout = 5000
        connection.readTimeout = 8000
        try {
            check(connection.responseCode == 200)
            val buffer = ByteArray(32 * 1024)
            var total = 0L
            val start = System.nanoTime()
            connection.inputStream.use { input ->
                while (System.nanoTime() - start < 15_000_000_000L) {
                    val read = input.read(buffer)
                    if (read < 0) break
                    total += read
                }
            }
            total * 8 / 1_000_000.0 / ((System.nanoTime() - start) / 1e9)
        } finally { connection.disconnect() }
    } catch (_: Exception) { null }
}
