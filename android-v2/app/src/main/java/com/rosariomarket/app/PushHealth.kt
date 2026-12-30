package com.rosariomarket.app

import android.app.ActivityManager
import android.app.AlertDialog
import android.app.ApplicationExitInfo
import android.app.NotificationManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.widget.Toast
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.RemoteMessage
import java.text.DateFormat
import java.util.Date

/** Local, user-visible health check. Never copies a token, identifier or message text. */
object PushHealth {
    const val EXTRA = "rm_notification_health"

    fun configure(ctx: Context) {
        if (Build.VERSION.SDK_INT >= 29) runCatching {
            FirebaseMessaging.getInstance().setNotificationDelegationEnabled(true)
        }
        runCatching {
            val shortcut = ShortcutInfo.Builder(ctx,"rm-notification-health")
                .setShortLabel("Avisos")
                .setLongLabel("Diagnóstico de notificaciones")
                .setIcon(Icon.createWithResource(ctx,R.drawable.ic_rm_notification))
                .setIntent(Intent(ctx,MainActivity::class.java).setAction(Intent.ACTION_VIEW)
                    .putExtra(EXTRA,true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                .build()
            ctx.getSystemService(ShortcutManager::class.java).addDynamicShortcuts(listOf(shortcut))
        }
    }

    private fun date(value: Long): String = if(value<=0) "Sin registro"
        else DateFormat.getDateTimeInstance(DateFormat.SHORT,DateFormat.MEDIUM).format(Date(value))

    private fun previousExit(ctx: Context): String {
        if(Build.VERSION.SDK_INT<30)return "No disponible"
        return runCatching {
            val exit=ctx.getSystemService(ActivityManager::class.java)
                .getHistoricalProcessExitReasons(ctx.packageName,0,8)
                .firstOrNull { it.processName==ctx.packageName } ?: return "Sin registro"
            val reason=when(exit.reason) {
                ApplicationExitInfo.REASON_USER_REQUESTED -> "Cierre solicitado por usuario o gestor de apps"
                ApplicationExitInfo.REASON_LOW_MEMORY -> "Memoria insuficiente"
                ApplicationExitInfo.REASON_CRASH, ApplicationExitInfo.REASON_CRASH_NATIVE -> "Fallo de aplicación"
                ApplicationExitInfo.REASON_ANR -> "Sin respuesta"
                ApplicationExitInfo.REASON_SIGNALED -> "Proceso terminado por señal"
                else -> "Código Android "+exit.reason
            }
            "$reason · "+date(exit.timestamp)
        }.getOrDefault("No disponible")
    }

    fun report(ctx: Context): String {
        val p=ctx.getSharedPreferences("rm_push",Context.MODE_PRIVATE)
        val h=ctx.getSharedPreferences("rm_push_health",Context.MODE_PRIVATE)
        val auth=p.getString("auth","").orEmpty()
        val manager=ctx.getSystemService(NotificationManager::class.java)
        val enabled=manager.areNotificationsEnabled() &&
            (manager.getNotificationChannel(NotificationHelper.CHANNEL)?.importance ?: 0)>NotificationManager.IMPORTANCE_NONE
        val unrestricted=ctx.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(ctx.packageName)
        val restricted=Build.VERSION.SDK_INT>=28 && ctx.getSystemService(ActivityManager::class.java).isBackgroundRestricted
        val delegated=if(Build.VERSION.SDK_INT>=29) runCatching { manager.notificationDelegate=="com.google.android.gms" }.getOrDefault(false) else false
        val registered=auth.isNotBlank() && p.getString("registered_auth","")==auth &&
            p.getString("fcm_token","").orEmpty().isNotBlank() &&
            p.getString("registered_fcm_token","")==p.getString("fcm_token","") &&
            p.getBoolean("registered_system_chat_v2",false)
        val version=ctx.packageManager.getPackageInfo(ctx.packageName,0).versionName
        val code=h.getInt("registration_http",-1)
        val priority=when(h.getInt("last_priority",0)){RemoteMessage.PRIORITY_NORMAL->"Normal";RemoteMessage.PRIORITY_HIGH->"Alta";else->"Sin registro"}
        return listOf(
            "Rosario Market $version",
            "Equipo: ${Build.MANUFACTURER} ${Build.MODEL} · Android ${Build.VERSION.RELEASE}",
            "Notificaciones: ${if(enabled) "Permitidas" else "Bloqueadas"}",
            "Batería: ${if(restricted) "Segundo plano restringido" else if(unrestricted) "Sin optimización" else "Optimización activa"}",
            "Google Play delegado: ${if(delegated) "Sí" else "No comprobado"}",
            "Registro de avisos: ${if(registered) "Confirmado" else "Pendiente"}",
            "Respuesta registro: ${if(code<0) "Sin registro" else if(code==0) "Sin conexión" else code.toString()}",
            "Último registro: "+date(p.getLong("registered_reply409_at",0)),
            "Último FCM nativo: "+date(h.getLong("last_fcm",0)),
            "Prioridad FCM: $priority",
            "Última recuperación: "+date(h.getLong("last_recovery",0)),
            "Último cierre: "+previousExit(ctx)
        ).joinToString("\n")
    }

    fun show(activity: MainActivity) {
        if(activity.isFinishing || activity.isDestroyed)return
        NotificationHelper.createChannel(activity)
        val details=report(activity)
        AlertDialog.Builder(activity)
            .setCustomTitle(MarketAlerts.title(activity,"Estado de notificaciones"))
            .setMessage(details+"\n\nSi tu equipo tiene Inicio automático o limpieza de memoria, permití Rosario Market en segundo plano. No hace falta borrar caché.")
            .setNegativeButton("Cerrar",null)
            .setNeutralButton("Copiar") { _,_ ->
                activity.getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Diagnóstico Rosario Market",details))
                Toast.makeText(activity,"Diagnóstico copiado",Toast.LENGTH_SHORT).show()
            }
            .setPositiveButton("Ajustes") { _,_ ->
                runCatching {
                    activity.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${activity.packageName}")))
                }
            }.show().also { MarketAlerts.style(it) }
    }
}
