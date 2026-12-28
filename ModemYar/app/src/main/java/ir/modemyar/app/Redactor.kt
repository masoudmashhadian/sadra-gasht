package ir.modemyar.app

/** رمزها و شناسه‌ها را پیش از ذخیره ساختار صفحه‌های مودم حذف می‌کند. */
object Redactor {
    private val input = Regex("<input\\b[^>]*>", RegexOption.IGNORE_CASE)
    private val privateType = Regex("type\\s*=\\s*[\"']?(password|text|hidden)", RegexOption.IGNORE_CASE)
    private val value = Regex("value\\s*=\\s*(\"[^\"]*\"|'[^']*'|[^\\s>]+)", RegexOption.IGNORE_CASE)
    private val sensitive = Regex("pass|pwd|key|psk|secret|user|ssid|serial|wpa|wep|pin", RegexOption.IGNORE_CASE)
    private val quoted = Regex("'[^'\n]*'|\"[^\"\n]*\"")
    private val mac = Regex("\\b([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\\b")
    private val ip = Regex("\\b(\\d{1,3}\\.){3}\\d{1,3}\\b")

    fun clean(html: String): String {
        var out = input.replace(html) { tag ->
            val t = tag.value
            if (privateType.containsMatchIn(t) || !t.contains("type", true)) value.replace(t, "value=\"***\"") else t
        }
        out = out.lines().joinToString("\n") { line ->
            if (sensitive.containsMatchIn(line) && !line.contains("<input", true)) quoted.replace(line, "\"***\"") else line
        }
        out = mac.replace(out, "XX:XX:XX:XX:XX:XX")
        return ip.replace(out) { if (it.value.startsWith("192.168.")) it.value else "x.x.x.x" }
    }
}
