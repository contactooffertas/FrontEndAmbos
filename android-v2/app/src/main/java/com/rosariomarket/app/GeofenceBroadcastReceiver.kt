package com.rosariomarket.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingEvent

class GeofenceBroadcastReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val event = GeofencingEvent.fromIntent(intent) ?: return
        if (event.hasError() || event.geofenceTransition != Geofence.GEOFENCE_TRANSITION_ENTER) return

        val token = GeofenceManager.session(context) ?: return
        val ids = event.triggeringGeofences.orEmpty().map { it.requestId }.toSet()
        val pending = goAsync()
        Thread {
            try {
                val shops = GeofenceManager.followed(token)
                val prefs = context.getSharedPreferences("geofence_cooldown", Context.MODE_PRIVATE)
                for (shop in shops.filter { it.id in ids }) {
                    synchronized(GeofenceBroadcastReceiver::class.java) {
                        val now = System.currentTimeMillis()
                        val key = "business_" + shop.id
                        if (GeofenceManager.session(context) == token && now - prefs.getLong(key, 0L) >= 21600000L) {
                            NotificationHelper.showNearby(context, shop.id, shop.name, "")
                            prefs.edit().putLong(key, now).apply()
                        }
                    }
                }
            } catch (_: Exception) {
                // Sin confirmación de la suscripción, no mostrar avisos.
            } finally {
                pending.finish()
            }
        }.start()
    }
}
