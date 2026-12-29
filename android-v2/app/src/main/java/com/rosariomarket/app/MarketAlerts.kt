package com.rosariomarket.app

import android.app.AlertDialog
import android.content.Context
import android.graphics.*
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.ViewGroup
import android.widget.*
import androidx.core.app.NotificationCompat

object MarketAlerts {
    private const val NAVY = 0xFF102C46.toInt()
    private const val ORANGE = 0xFFFF872B.toInt()
    private fun Context.dp(value:Int) = (value * resources.displayMetrics.density).toInt()
    private fun surface(color:Int, radius:Float) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = radius
    }

    private fun logo(ctx:Context):Bitmap {
        val bitmap = Bitmap.createBitmap(160,160,Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        paint.color = NAVY
        canvas.drawCircle(80f,80f,80f,paint)
        paint.color = ORANGE
        canvas.drawCircle(80f,80f,70f,paint)
        paint.color = Color.WHITE
        canvas.drawCircle(80f,80f,65f,paint)
        ctx.getDrawable(R.drawable.app_icon)?.apply {
            canvas.clipPath(Path().apply { addCircle(80f,80f,64f,Path.Direction.CW) })
            setBounds(16,16,144,144)
            draw(canvas)
        }
        return bitmap
    }

    fun notification(ctx:Context,type:String):NotificationCompat.Builder {
        val section = when(type) {
            "chat_message" -> "Mensajes"
            "group_message" -> "Grupos"
            "wanted" -> "Estoy buscando"
            "order" -> "Pedidos"
            "nearby_business" -> "Cerca tuyo"
            "product" -> "Ofertas"
            "announcement" -> "Novedades"
            "update" -> "Actualización"
            "reaction" -> "Reacciones"
            else -> "Avisos"
        }
        return NotificationCompat.Builder(ctx, if (type == "nearby_business") NotificationHelper.NEARBY else NotificationHelper.CHANNEL)
            .setSmallIcon(R.drawable.ic_rm_notification)
            .setColor(ORANGE).setLargeIcon(logo(ctx)).setSubText(section)
    }

    private fun banner(ctx:Context, headline:String) = with(ctx) {
        val row = LinearLayout(ctx).apply {
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16),dp(14),dp(16),dp(14))
            background = surface(NAVY,dp(18).toFloat())
        }
        row.addView(ImageView(ctx).apply { setImageBitmap(logo(ctx)) },dp(48),dp(48))
        val content = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10),0,0,0)
        }
        content.addView(TextView(ctx).apply {
            text = "Rosario Market"
            setTextColor(ORANGE)
            textSize = 14f
            typeface = Typeface.DEFAULT_BOLD
        })
        content.addView(TextView(ctx).apply {
            text = headline
            setTextColor(Color.WHITE)
            textSize = 17f
            typeface = Typeface.DEFAULT_BOLD
        })
        row.addView(content,LinearLayout.LayoutParams(0,ViewGroup.LayoutParams.WRAP_CONTENT,1f))
        row
    }

    fun title(ctx:Context, text:String) = banner(ctx,text)

    fun style(dialog:AlertDialog) {
        val ctx = dialog.context
        dialog.window?.setBackgroundDrawable(surface(Color.WHITE,ctx.dp(18).toFloat()))
        dialog.findViewById<TextView>(android.R.id.message)?.setTextColor(NAVY)
        dialog.getButton(AlertDialog.BUTTON_NEGATIVE)?.setTextColor(NAVY)
        dialog.getButton(AlertDialog.BUTTON_POSITIVE)?.apply {
            background = surface(ORANGE,ctx.dp(12).toFloat())
            setTextColor(NAVY)
            setPadding(ctx.dp(14),0,ctx.dp(14),0)
            isAllCaps = false
        }
    }

    fun notice(root:FrameLayout, message:String) {
        val ctx = root.context
        root.findViewWithTag<LinearLayout>("rmNotice")?.let { root.removeView(it) }
        val view = banner(ctx,message).apply {
            tag = "rmNotice"
            elevation = ctx.dp(8).toFloat()
            accessibilityLiveRegion = android.view.View.ACCESSIBILITY_LIVE_REGION_POLITE
        }
        val params = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT,Gravity.TOP)
        params.setMargins(ctx.dp(12),ctx.dp(46),ctx.dp(12),0)
        root.addView(view,params)
        view.setOnClickListener { root.removeView(view) }
        view.postDelayed({ root.removeView(view) },4500L)
    }
}
