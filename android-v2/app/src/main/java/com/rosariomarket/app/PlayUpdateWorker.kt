package com.rosariomarket.app

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.work.*
import com.google.android.gms.tasks.Tasks
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.install.model.UpdateAvailability
import java.util.concurrent.TimeUnit

class PlayUpdateWorker(ctx: Context, params: WorkerParameters) : Worker(ctx,params) {
    companion object {
        fun schedule(ctx: Context) {
            val request = PeriodicWorkRequestBuilder<PlayUpdateWorker>(6,TimeUnit.HOURS)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
            WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("rm-play-update",ExistingPeriodicWorkPolicy.KEEP,request)
        }
    }

    override fun doWork(): Result {
        val ctx = applicationContext
        val prefs = ctx.getSharedPreferences("rm_updates",Context.MODE_PRIVATE)
        val manager = ctx.getSystemService(NotificationManager::class.java)
        return try {
            val info = Tasks.await(AppUpdateManagerFactory.create(ctx).appUpdateInfo,20,TimeUnit.SECONDS)
            if (info.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE) {
                manager.cancel(41006)
                return Result.success()
            }
            val version = info.availableVersionCode()
            if (prefs.getInt("alerted",0) == version || !NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return Result.success()
            NotificationHelper.createChannel(ctx)
            val intent = Intent(Intent.ACTION_VIEW,Uri.parse("https://play.google.com/store/apps/details?id="+ctx.packageName))
                .setPackage("com.android.vending")
            val link = PendingIntent.getActivity(ctx,41006,intent,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val alert = NotificationCompat.Builder(ctx,"rm_notifications_v398")
                .setSmallIcon(R.drawable.ic_rm_notification)
                .setContentTitle("Actualización disponible")
                .setContentText("Tocá para actualizar Rosario Market desde Google Play.")
                .setContentIntent(link).setAutoCancel(true).setOnlyAlertOnce(true).build()
            manager.notify(41006,alert)
            prefs.edit().putInt("alerted",version).apply()
            Result.success()
        } catch (_: Exception) { if (runAttemptCount < 2) Result.retry() else Result.failure() }
    }
}
