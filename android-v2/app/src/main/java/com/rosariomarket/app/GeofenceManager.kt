package com.rosariomarket.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import androidx.work.*
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingRequest
import com.google.android.gms.location.LocationServices
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

object GeofenceManager {
    private const val RADIUS = 300f
    private const val MAX_GEOFENCES = 90
    private const val API = "https://new-backend-lovat.vercel.app/api/user/following-businesses?geofences=1"
    private val client = OkHttpClient.Builder().callTimeout(6, TimeUnit.SECONDS).build()

    private fun auth(context: Context) = context.getSharedPreferences("rm_push", Context.MODE_PRIVATE).getString("auth", "").orEmpty()
    private fun key(token: String) = android.util.Base64.encodeToString(java.security.MessageDigest.getInstance("SHA-256").digest(token.toByteArray()), android.util.Base64.NO_WRAP)
    fun session(context: Context): String? {
        val token=auth(context)
        val account=ChatDelivery.accountId(token)
        if(account.isBlank())return null
        val state=context.getSharedPreferences("geofence_state",Context.MODE_PRIVATE)
        val optIn=state.getString("optIn300",null)
        if(optIn==key(token)) state.edit().putString("optIn300","account:$account").apply()
        return token.takeIf { optIn==key(token) || optIn=="account:$account" }
    }
    fun enable(context: Context): Boolean {
        val token = auth(context)
        val account=ChatDelivery.accountId(token)
        if (account.isBlank()) return false
        context.getSharedPreferences("geofence_state", Context.MODE_PRIVATE).edit().putString("optIn300", "account:$account").apply()
        return true
    }
    fun disable(context: Context) {
        context.getSharedPreferences("geofence_state", Context.MODE_PRIVATE).edit().remove("optIn300").apply()
        WorkManager.getInstance(context).cancelUniqueWork("rosario-market-geofence-refresh")
        clearRegions(context)
    }
    private fun clearRegions(context: Context) {
        invalidateRegistration(context)
        context.getSharedPreferences("geofences", Context.MODE_PRIVATE).edit().clear().apply()
        val pi = PendingIntent.getBroadcast(context, 2020, Intent(context, GeofenceBroadcastReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE)
        LocationServices.getGeofencingClient(context).removeGeofences(pi)
    }
    @Volatile private var registrationInProgress = false

    fun invalidateRegistration(context: Context) {
        context.getSharedPreferences("geofence_state", Context.MODE_PRIVATE)
            .edit().remove("fingerprint").apply()
    }

    fun scheduleRefresh(context: Context) {
        if (session(context) == null) { clearRegions(context); return }
        val request = PeriodicWorkRequestBuilder<GeofenceRefreshWorker>(15, TimeUnit.MINUTES)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork("rosario-market-geofence-refresh", ExistingPeriodicWorkPolicy.UPDATE, request)
    }

    fun refresh(context: Context) {
        if (session(context) == null) return
        val job = OneTimeWorkRequestBuilder<GeofenceRefreshWorker>()
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork("rm-nearby-now", ExistingWorkPolicy.KEEP, job)
    }

    internal fun sync(context: Context) {
        val token = session(context) ?: return
        val places = followed(context,token).take(MAX_GEOFENCES)
        if (session(context) != token) return
        if (places.isEmpty()) clearRegions(context) else register(context, places, token)
    }

    internal fun followed(context: Context,token: String): List<BusinessPlace> {
        val account=ChatDelivery.accountId(token)
        val deviceKey=NativeDeviceAccess.key(context,account)
        val builder=Request.Builder()
        val request=if(deviceKey.isNotBlank()) NativeDeviceAccess.authorize(builder.url(NativeDeviceAccess.API+"/user/native-geofences"),account,deviceKey).build()
            else builder.url(API).header("Authorization","Bearer $token").build()
        return client.newCall(request).execute().use {
            check(it.isSuccessful)
            parseBusinesses(it.body?.string().orEmpty())
        }
    }

    private fun parseBusinesses(raw: String): List<BusinessPlace> {
        val root = runCatching { JSONObject(raw) }.getOrNull()
        val array: JSONArray = when {
            root?.optJSONArray("businesses") != null -> root.getJSONArray("businesses")
            root?.optJSONArray("results") != null -> root.getJSONArray("results")
            root?.optJSONArray("data") != null -> root.getJSONArray("data")
            else -> runCatching { JSONArray(raw) }.getOrElse { JSONArray() }
        }
        return buildList {
            for (i in 0 until array.length()) {
                val b = array.optJSONObject(i) ?: continue
                val id = b.optString("_id", b.optString("id")); val loc = b.optJSONObject("location"); val c = loc?.optJSONArray("coordinates")
                val x = c?.optDouble(0, Double.NaN) ?: Double.NaN; val y = c?.optDouble(1, Double.NaN) ?: Double.NaN
                if (id.isNotBlank() && x in -180.0..180.0 && y in -90.0..90.0 && (x != 0.0 || y != 0.0)) add(BusinessPlace(id, b.optString("name", "Negocio cercano"), y, x, b.optString("address").takeIf { it.isNotBlank() }))
            }
        }
    }

    @SuppressLint("MissingPermission")
    private fun register(context: Context, places: List<BusinessPlace>, token: String) {
        if (places.isEmpty() || ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return
        if (Build.VERSION.SDK_INT >= 29 && ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED) return
        val fingerprint = places.sortedBy { it.id }.joinToString(";") {
            "${it.id}:${it.lat}:${it.lng}:${it.name}:${it.address.orEmpty()}"
        }
        val state = context.getSharedPreferences("geofence_state", Context.MODE_PRIVATE)
        synchronized(this) {
            if (registrationInProgress || (state.getString("fingerprint", null) == fingerprint && System.currentTimeMillis() - state.getLong("synced",0L) < 21600000L)) return
            registrationInProgress = true
        }
        try {
        val prefs = context.getSharedPreferences("geofences", Context.MODE_PRIVATE); val editor = prefs.edit().clear()
        val fences = places.map { p ->
            editor.putString(p.id, "${p.name}|${p.address.orEmpty()}")
            Geofence.Builder().setRequestId(p.id).setCircularRegion(p.lat, p.lng, RADIUS)
                .setTransitionTypes(Geofence.GEOFENCE_TRANSITION_ENTER).setExpirationDuration(Geofence.NEVER_EXPIRE).setNotificationResponsiveness(30_000).build()
        }; editor.apply()
        // If the user is already inside a 300 m radius when Android restores
        // the fences, trigger ENTER immediately. The per-business cooldown below
        // prevents repeated alerts when the app or phone restarts.
        val request = GeofencingRequest.Builder()
            .setInitialTrigger(GeofencingRequest.INITIAL_TRIGGER_ENTER)
            .addGeofences(fences)
            .build()
        val pi = PendingIntent.getBroadcast(context, 2020, Intent(context, GeofenceBroadcastReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE)
        val client = LocationServices.getGeofencingClient(context)
        Tasks.await(client.removeGeofences(pi), 15, TimeUnit.SECONDS)
        invalidateRegistration(context)
        if (session(context) != token) return
        Tasks.await(client.addGeofences(request, pi), 20, TimeUnit.SECONDS)
        if (session(context) != token) { clearRegions(context); return }
        state.edit().putString("fingerprint", fingerprint).putLong("synced",System.currentTimeMillis()).apply()
        } finally { registrationInProgress = false }
    }
}
