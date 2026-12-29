package com.rosariomarket.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingEvent

import androidx.work.*

class GeofenceBroadcastReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val event = GeofencingEvent.fromIntent(intent) ?: return
        if (event.hasError()) {
            GeofenceManager.invalidateRegistration(context)
            GeofenceManager.refresh(context)
            return
        }
        if (event.geofenceTransition != Geofence.GEOFENCE_TRANSITION_ENTER) return
        val session=GeofenceManager.session(context) ?: return
        val account=ChatDelivery.accountId(session)
        val ids = event.triggeringGeofences.orEmpty().map { it.requestId }.take(90)
        if (ids.isEmpty()) return
        val job = OneTimeWorkRequestBuilder<NearbyEntryWorker>()
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setBackoffCriteria(BackoffPolicy.LINEAR, 10, java.util.concurrent.TimeUnit.SECONDS)
            .setInputData(workDataOf("shops" to ids.toTypedArray(), "at" to System.currentTimeMillis(),"account" to account))
            .apply { if (android.os.Build.VERSION.SDK_INT >= 31) setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST) }
            .build()
        val pending = goAsync()
        WorkManager.getInstance(context).enqueue(job).result
            .addListener(Runnable { pending.finish() }, java.util.concurrent.Executor { it.run() })
    }
}

class NearbyEntryWorker(ctx: Context, params: WorkerParameters) : Worker(ctx,params) {
    override fun doWork(): Result {
        val context = applicationContext
        val token = GeofenceManager.session(context) ?: return Result.success()
        val account=ChatDelivery.accountId(token)
        if(account != inputData.getString("account"))return Result.success()
        if (System.currentTimeMillis() - inputData.getLong("at",0L) > 180000L) return Result.success()
        val ids = inputData.getStringArray("shops")?.toSet() ?: return Result.success()
        return try {
                val shops = GeofenceManager.followed(context,token)
                val prefs = context.getSharedPreferences("geofence_cooldown", Context.MODE_PRIVATE)
                for (shop in shops.filter { it.id in ids }) {
                    synchronized(GeofenceBroadcastReceiver::class.java) {
                        val now = System.currentTimeMillis()
                        val key = "business_${account}_" + shop.id
                        if (GeofenceManager.session(context) == token && now - prefs.getLong(key, 0L) >= 21600000L) {
                            if (!NotificationHelper.nearbyEnabled(context)) return Result.success()
                            NotificationHelper.showNearby(context, shop.id, shop.name, "")
                            prefs.edit().putLong(key, now).apply()
                        }
                    }
                }
            Result.success()
        } catch (_: Exception) {
            if (runAttemptCount < 5) Result.retry() else Result.failure()
        }
    }
}

