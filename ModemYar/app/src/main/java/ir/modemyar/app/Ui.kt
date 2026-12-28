package ir.modemyar.app

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

object Ui {
    val BG = Color.rgb(9, 17, 31)
    val CARD = Color.rgb(20, 32, 53)
    val TEXT = Color.rgb(236, 243, 252)
    val MUTED = Color.rgb(140, 160, 188)
    val ACCENT = Color.rgb(45, 212, 191)
    val GOOD = Color.rgb(74, 222, 128)
    val WARN = Color.rgb(251, 191, 36)
    val BAD = Color.rgb(248, 113, 113)

    fun dp(c: Context, v: Int) = (v * c.resources.displayMetrics.density).toInt()

    fun round(c: Context, color: Int, radius: Int = 16) = GradientDrawable().apply {
        setColor(color); cornerRadius = dp(c, radius).toFloat()
    }

    fun label(c: Context, value: String, size: Float = 14f, color: Int = TEXT, bold: Boolean = false) =
        TextView(c).apply {
            text = value
            textSize = size
            setTextColor(color)
            textDirection = View.TEXT_DIRECTION_ANY_RTL
            textAlignment = View.TEXT_ALIGNMENT_VIEW_START
            if (bold) typeface = Typeface.DEFAULT_BOLD
            setPadding(0, dp(c, 3), 0, dp(c, 3))
        }

    fun column(c: Context) = LinearLayout(c).apply { orientation = LinearLayout.VERTICAL }

    fun card(c: Context) = column(c).apply {
        background = round(c, CARD)
        setPadding(dp(c, 16), dp(c, 14), dp(c, 16), dp(c, 14))
        layoutParams = spaced(c)
    }

    fun button(c: Context, title: String, primary: Boolean = false, action: () -> Unit) = Button(c).apply {
        text = title
        isAllCaps = false
        gravity = Gravity.CENTER
        setTextColor(if (primary) BG else ACCENT)
        background = round(c, if (primary) ACCENT else Color.rgb(28, 45, 71), 12)
        stateListAnimator = null
        layoutParams = spaced(c)
        setOnClickListener { action() }
    }

    fun spaced(c: Context) = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { bottomMargin = dp(c, 10) }
}
