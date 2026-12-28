package ir.modemyar.app

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.view.View

class LatencyGraph(context: Context) : View(context) {
    private val samples = ArrayList<Long?>()
    private val density = resources.displayMetrics.density
    private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Ui.ACCENT; style = Paint.Style.STROKE; strokeWidth = 2.5f * density
    }
    private val grid = Paint().apply { color = 0x22FFFFFF; strokeWidth = density }
    private val lost = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Ui.BAD }
    private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Ui.MUTED; textSize = 11 * density }

    fun add(value: Long?) {
        samples.add(value)
        if (samples.size > 40) samples.removeAt(0)
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        val max = maxOf(100L, samples.filterNotNull().maxOrNull() ?: 0L)
        val top = 16 * density
        val h = height - top - 6 * density
        for (i in 0..2) canvas.drawLine(0f, top + h * i / 2, width.toFloat(), top + h * i / 2, grid)
        canvas.drawText("$max ms", 0f, 11 * density, text)
        val path = Path()
        var drawing = false
        samples.forEachIndexed { i, v ->
            val x = width * i / 39f
            if (v == null) {
                canvas.drawCircle(x, top + h, 3 * density, lost)
                drawing = false
            } else {
                val y = top + h - h * v / max
                if (drawing) path.lineTo(x, y) else path.moveTo(x, y)
                drawing = true
            }
        }
        canvas.drawPath(path, line)
    }
}
