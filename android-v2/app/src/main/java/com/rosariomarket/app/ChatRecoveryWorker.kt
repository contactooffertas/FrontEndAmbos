package com.rosariomarket.app

import android.content.Context
import android.util.Base64
import androidx.work.*
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/** Native message delivery, independent from the web page and Android activity. */
object ChatDelivery {
    fun accountId(auth: String): String = runCatching {
        val payload = JSONObject(String(Base64.decode(auth.split(".")[1], Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING), Charsets.UTF_8))
        payload.optString("id", payload.optString("_id"))
    }.getOrDefault("")

    @Synchronized
    fun receive(ctx: Context, data: Map<String,String>) {
        val auth = ctx.getSharedPreferences("rm_push", Context.MODE_PRIVATE).getString("auth","").orEmpty()
        val account = accountId(auth)
        val recipient = data["recipient"].orEmpty()
        val id = data["messageId"].orEmpty()
        val conversation = data["conversationId"].orEmpty()
        if (account.isBlank() || account != recipient || !Regex("[a-f0-9]{24}").matches(id) || !Regex("[a-f0-9]{24}").matches(conversation)) return
        val cache = ctx.getSharedPreferences("rm_chat_delivered", Context.MODE_PRIVATE)
        val key = "$account:$id"
        val now = System.currentTimeMillis()
        // Message identity survives process death; recovery and FCM cannot
        // display two alerts or replace the first with a generic fallback.
        if (!cache.contains(key)) {
            NotificationHelper.show(ctx, data["title"] ?: "Mensaje de Rosario Market",
                data["body"] ?: "Te enviaron un mensaje", data["url"] ?: "/chatpage?conversationId=$conversation",
                conversation, id, data["badgeCount"]?.toIntOrNull()?.coerceAtLeast(1) ?: 1,
                data["type"] ?: "chat_message", id, "", data - "receipt")
            val edit = cache.edit().putLong(key, now)
            cache.all.forEach { (k,v) -> if(v is Long && now-v > 172800000L) edit.remove(k) }
            edit.commit()
        }
        // A real device receipt; no read confirmation until the chat is opened.
        FcmDelivery.enqueue(ctx,id,account)
    }
}

/** FCM is the immediate path. WorkManager only recovers missed pushes and retries
 * after connectivity returns, subject to Android's background scheduling. */
class ChatRecoveryWorker(ctx: Context, params: WorkerParameters) : Worker(ctx,params) {
    companion object {
        private const val PERIODIC = "rm-chat-recovery"
        private const val ONCE = "rm-chat-recovery-now"
        private val constraints = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
        fun schedule(ctx: Context) {
            val request = PeriodicWorkRequestBuilder<ChatRecoveryWorker>(15,TimeUnit.MINUTES)
                .setConstraints(constraints).build()
            WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(PERIODIC,ExistingPeriodicWorkPolicy.KEEP,request)
        }
        fun enqueue(ctx: Context) {
            val request = OneTimeWorkRequestBuilder<ChatRecoveryWorker>().setConstraints(constraints).build()
            WorkManager.getInstance(ctx).enqueueUniqueWork(ONCE,ExistingWorkPolicy.KEEP,request)
        }
        fun cancel(ctx: Context) {
            WorkManager.getInstance(ctx).cancelUniqueWork(PERIODIC)
            WorkManager.getInstance(ctx).cancelUniqueWork(ONCE)
        }
    }
    override fun doWork(): Result {
        val ctx=applicationContext
        val prefs=ctx.getSharedPreferences("rm_push",Context.MODE_PRIVATE)
        val auth=prefs.getString("auth","").orEmpty()
        if (auth.isBlank() || ChatDelivery.accountId(auth).isBlank()) return Result.success()
        val request=Request.Builder().url("https://new-backend-lovat.vercel.app/api/chat/pending-delivery")
            .header("Authorization","Bearer $auth").build()
        return try {
            OkHttpClient.Builder().callTimeout(20,TimeUnit.SECONDS).build().newCall(request).execute().use { response ->
                if (response.code == 401 || response.code == 403) return Result.success()
                if (!response.isSuccessful) return Result.retry()
                val messages=JSONObject(response.body?.string().orEmpty()).optJSONArray("messages") ?: return Result.success()
                for (i in 0 until messages.length()) {
                    if (prefs.getString("auth","") != auth) break
                    val message=messages.getJSONObject(i)
                    val data=message.keys().asSequence().associateWith { message.optString(it) }
                    ChatDelivery.receive(ctx,data)
                }
                Result.success()
            }
        } catch (_: Exception) { Result.retry() }
    }
}
