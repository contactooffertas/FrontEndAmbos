package com.rosariomarket.app

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.RemoteInput
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.TimeUnit

class WantedReplyReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val text = RemoteInput.getResultsFromIntent(intent)?.getCharSequence("answer")?.toString()?.trim().orEmpty()
        val wanted = intent.getStringExtra("wanted") ?: return
        val seller = intent.getStringExtra("seller") ?: return
        val recipient = intent.getStringExtra("recipient") ?: return
        val id = intent.getIntExtra("id", 0)
        if (!listOf(wanted, seller, recipient).all { Regex("[a-f0-9]{24}").matches(it) }) return
        val pending = goAsync()
        Thread {
            try {
                val ok = runCatching {
                    val auth = context.getSharedPreferences("rm_push", Context.MODE_PRIVATE).getString("auth", "").orEmpty()
                    require(auth.isNotBlank() && text.length in 1..600)
                    val json = JSONObject().put("seller", seller).put("replyAs", recipient)
                        .put("text", text).put("nonce", UUID.randomUUID().toString())
                    val request = Request.Builder()
                        .url("https://new-backend-lovat.vercel.app/api/wanted/$wanted/messages")
                        .header("Authorization", "Bearer $auth")
                        .post(json.toString().toRequestBody("application/json".toMediaType())).build()
                    OkHttpClient.Builder().callTimeout(7, TimeUnit.SECONDS).build()
                        .newCall(request).execute().use { it.isSuccessful }
                }.getOrDefault(false)
                context.getSystemService(NotificationManager::class.java).cancel(id)
                if (!ok) NotificationHelper.show(context, "Revisá tu respuesta",
                    "No pudimos confirmar el envío. Abrí la conversación para verificarlo.",
                    "/busquedas?id=$wanted", "", "", 1, "wanted", "error-$id", "")
            } finally {
                pending.finish()
            }
        }.start()
    }
}
