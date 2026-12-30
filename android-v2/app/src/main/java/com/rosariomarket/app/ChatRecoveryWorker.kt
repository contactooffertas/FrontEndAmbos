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

    fun acknowledgeOpened(ctx: Context, intent: android.content.Intent) {
        val data = listOf("type","messageId","recipient","conversationId","deviceId","deliveryExpiresAt","deliveryProof")
            .associateWith { intent.getStringExtra(it).orEmpty() }
        if(data["type"] !in setOf("chat_message","group_message") || data["deliveryProof"].isNullOrBlank()) return
        val account=accountId(ctx.getSharedPreferences("rm_push",Context.MODE_PRIVATE).getString("auth","").orEmpty())
        val id=data["messageId"].orEmpty()
        if(!DeliveryProtocol.belongsTo(account,data["recipient"].orEmpty(),id,data["conversationId"].orEmpty()))return
        synchronized(this) {
            ctx.getSharedPreferences("rm_chat_delivered",Context.MODE_PRIVATE).edit()
                .putLong("$account:$id",System.currentTimeMillis()).commit()
        }
        FcmDelivery.enqueue(ctx,data.filterKeys { it in setOf("messageId","recipient","deviceId","deliveryExpiresAt","deliveryProof") })
    }

    fun receive(ctx: Context, data: Map<String,String>, immediate: Boolean = true): Boolean {
        val auth = ctx.getSharedPreferences("rm_push", Context.MODE_PRIVATE).getString("auth","").orEmpty()
        val account = accountId(auth)
        val recipient = data["recipient"].orEmpty()
        val id = data["messageId"].orEmpty()
        val conversation = data["conversationId"].orEmpty()
        if (!DeliveryProtocol.belongsTo(account,recipient,id,conversation)) return false
        val cache = ctx.getSharedPreferences("rm_chat_delivered", Context.MODE_PRIVATE)
        val key = "$account:$id"
        val now = System.currentTimeMillis()
        // Message identity survives process death; recovery and FCM cannot
        // display two alerts or replace the first with a generic fallback.
        synchronized(this) {
        if (ctx.getSharedPreferences("rm_push", Context.MODE_PRIVATE).getString("auth","") != auth) return false
        if (!cache.contains(key)) {
            // Stable tag replaces a system-rendered alert in place, without a second sound.
            NotificationHelper.show(ctx, data["title"] ?: "Mensaje de Rosario Market",
                data["body"] ?: "Te enviaron un mensaje", data["url"] ?: "/chatpage?conversationId=$conversation",
                conversation, id, data["badgeCount"]?.toIntOrNull()?.coerceAtLeast(1) ?: 1,
                data["type"] ?: "chat_message", id, "", data - "receipt")
            val edit = cache.edit().putLong(key, now)
            cache.all.forEach { (k,v) -> if(v is Long && now-v > 691200000L) edit.remove(k) }
            edit.commit()
        }
        }
        // A real device receipt; no read confirmation until the chat is opened.
        val receiptData = data.filterKeys { it in setOf("messageId","recipient","deviceId","deliveryExpiresAt","deliveryProof") }
        FcmDelivery.enqueue(ctx,receiptData)
        return !immediate || DeliveryProtocol.confirmed(DeliveryReceipt.confirm(ctx,receiptData))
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
        fun enqueue(ctx: Context): Operation {
            val request = OneTimeWorkRequestBuilder<ChatRecoveryWorker>().setConstraints(constraints)
                .apply { if (android.os.Build.VERSION.SDK_INT >= 31) setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST) }.build()
            return WorkManager.getInstance(ctx).enqueueUniqueWork(ONCE,ExistingWorkPolicy.KEEP,request)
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
        val account=ChatDelivery.accountId(auth)
        val key=NativeDeviceAccess.key(ctx,account)
        val client=OkHttpClient.Builder().callTimeout(15,TimeUnit.SECONDS).build()
        return try {
            // Immediate on boot/upgrade/reconnect, periodic otherwise. Never
            // requires the activity or WebView to be running.
            for (page in 0 until 4) {
                if (prefs.getString("auth","") != auth) return Result.success()
                val before=System.currentTimeMillis()
                val builder=Request.Builder()
                val request=if(key.isNotBlank()) NativeDeviceAccess.authorize(builder.url(NativeDeviceAccess.API+"/chat/native-pending-delivery"),account,key).build()
                    else builder.url(NativeDeviceAccess.API+"/chat/pending-delivery").header("Authorization","Bearer $auth").build()
                val packet=client.newCall(request).execute().use { response ->
                    if(response.code == 401 || response.code == 403) {
                        // Registration may not yet have completed after upgrade.
                        if(key.isNotBlank()) FcmRegistration.renewNow(ctx)
                        return if(runAttemptCount < 3) Result.retry() else Result.success()
                    }
                    if(!response.isSuccessful) return Result.retry()
                    JSONObject(response.body?.string().orEmpty())
                }
                if(prefs.getString("auth","") != auth) return Result.success()
                ctx.getSharedPreferences("rm_push_health",Context.MODE_PRIVATE).edit()
                    .putLong("last_recovery",System.currentTimeMillis()).apply()
                val messages=packet.optJSONArray("messages") ?: return Result.success()
                val unread=packet.optJSONArray("unreadMessageIds")
                val count=packet.optInt("badgeCount",-1)
                if(unread!=null && count in 0..500) {
                    val ids=(0 until unread.length()).map { unread.optString(it) }.toSet()
                    NotificationHelper.reconcileChat(ctx,ids,before)
                }
                var confirmed=true
                for (i in 0 until messages.length()) {
                    if (prefs.getString("auth","") != auth) return Result.success()
                    val message=messages.getJSONObject(i)
                    val data=message.keys().asSequence().associateWith { message.optString(it) }
                    if(!ChatDelivery.receive(ctx,data)) confirmed=false
                }
                if(!confirmed) return Result.retry()
                if(messages.length()<50) return Result.success()
            }
            // More messages than one bounded worker run; keep processing later.
            Result.retry()
        } catch (_: Exception) { Result.retry() }
    }
}
