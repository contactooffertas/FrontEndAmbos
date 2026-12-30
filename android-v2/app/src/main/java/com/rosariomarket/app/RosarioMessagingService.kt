package com.rosariomarket.app

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OutOfQuotaPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class RosarioMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        super.onNewToken(token)
        val auth = getSharedPreferences("rm_push", MODE_PRIVATE).getString("auth", "").orEmpty()
        if (auth.isNotBlank()) FcmRegistration.send(this, auth, token)
    }

    override fun onDeletedMessages() {
        super.onDeletedMessages()
        ChatRecoveryWorker.enqueue(this)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        getSharedPreferences("rm_push_health", MODE_PRIVATE).edit()
            .putLong("last_fcm",System.currentTimeMillis())
            .putInt("last_priority",message.priority)
            .putInt("original_priority",message.originalPriority).apply()
        val data = message.data
        // Chat messages use a single native presentation and a durable receipt.
        if (data["type"].orEmpty() in setOf("chat_message","group_message") && data["messageId"].orEmpty().isNotBlank()) {
            ChatDelivery.receive(this, data)
            return
        }
        val account = ChatDelivery.accountId(getSharedPreferences("rm_push",MODE_PRIVATE).getString("auth","").orEmpty())
        val recipient = data["recipient"].orEmpty()
        if (account.isBlank() || (recipient.isNotBlank() && recipient != account)) return
        val receipt = data["receipt"].orEmpty()
        val prefs = getSharedPreferences("rm_push", MODE_PRIVATE)
        if (receipt.isNotEmpty() && getSharedPreferences("rm_receipts", MODE_PRIVATE).contains(receipt)) return
        val title = data["title"] ?: message.notification?.title ?: "Rosario Market"
        val body = data["body"] ?: message.notification?.body ?: "Tenés una notificación nueva"
        val url = data["url"] ?: "/"
        val conversationId = data["conversationId"].orEmpty()
        val messageId = data["messageId"].orEmpty()
        val count = data["badgeCount"]?.toIntOrNull()?.coerceAtLeast(1) ?: 1
        val type = data["type"] ?: "general"
        val tag = data["tag"].orEmpty()
        val image = data["image"].orEmpty()

        // Enqueue first: WorkManager retries the receipt when the network is
        // temporarily unavailable, even if Android stops this service.
        // Non-chat events never mark chat messages as delivered.

        NotificationHelper.show(
            context = this,
            title = title,
            body = body,
            url = url,
            conversationId = conversationId,
            messageId = messageId,
            badgeCount = count,
            type = type,
            tag = tag,
            imageUrl = image,
            reply = data,
        )
        if (receipt.isNotEmpty()) {
            val cache = getSharedPreferences("rm_receipts", MODE_PRIVATE)
            val now = System.currentTimeMillis()
            val edit = cache.edit().putLong(receipt, now)
            cache.all.forEach { (key, value) -> if (value is Long && now-value > 86400000L) edit.remove(key) }
            edit.apply()
            if (data["backup"] != "1") runCatching {
                val token = prefs.getString("fcm_token", "").orEmpty()
                val auth = prefs.getString("auth","").orEmpty()
                val json = JSONObject().put("token",token).put("receipt",receipt)
                val request = Request.Builder()
                    .url("https://new-backend-lovat.vercel.app/api/push/fcm/receipt")
                    .header("Authorization","Bearer $auth")
                    .post(json.toString().toRequestBody("application/json".toMediaType())).build()
                OkHttpClient.Builder().callTimeout(4,TimeUnit.SECONDS).build().newCall(request).execute().close()
            }
        }
    }
}

object FcmRegistration {
    fun schedule(context: Context) {
        ChatRecoveryWorker.schedule(context)
        val job = androidx.work.PeriodicWorkRequestBuilder<PushRenewWorker>(6, TimeUnit.HOURS)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork("rm-push-renew", androidx.work.ExistingPeriodicWorkPolicy.KEEP, job)
    }

    fun renewNow(context: Context): androidx.work.Operation {
        val job=OneTimeWorkRequestBuilder<PushRenewWorker>()
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .apply { if (android.os.Build.VERSION.SDK_INT >= 31) setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST) }
            .build()
        return WorkManager.getInstance(context).enqueueUniqueWork("rm-push-renew-now",ExistingWorkPolicy.KEEP,job)
    }

    private val client = OkHttpClient.Builder().callTimeout(15,TimeUnit.SECONDS).build()
    private const val RETRY_WINDOW_MS = 6 * 60 * 60 * 1000L

    fun send(context: Context, auth: String, token: String) {
        val prefs = context.getSharedPreferences("rm_push", Context.MODE_PRIVATE)
        if (prefs.getString("auth", "") != auth) return
        prefs.edit().putString("fcm_token", token).apply()

        val request = OneTimeWorkRequestBuilder<PushRegistrationWorker>()
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork("rm-push-"+auth.hashCode()+"-"+token.hashCode(), ExistingWorkPolicy.KEEP, request)
    }

    @Synchronized fun sync(context: Context): Boolean {
        val prefs = context.getSharedPreferences("rm_push", Context.MODE_PRIVATE)
        val auth = prefs.getString("auth","").orEmpty()
        val token = prefs.getString("fcm_token","").orEmpty()
        if (auth.isBlank() || token.isBlank()) return true
        val account=ChatDelivery.accountId(auth)
        val key=NativeDeviceAccess.key(context,account,create=true)
        if(key.isBlank()) return false
        val sameToken = prefs.getString("registered_fcm_token", "") == token
        val sameAuth = prefs.getBoolean("registered_system_chat_v2",false) && prefs.getString("registered_auth", "") == auth && prefs.getString("registered_recovery_key","")==key
        val lastSuccess = prefs.getLong("registered_reply409_at", 0L)
        if (sameToken && sameAuth && System.currentTimeMillis() - lastSuccess < RETRY_WINDOW_MS) return true

        return runCatching {
            val json = JSONObject().put("token", token).put("platform", "android").put("inlineReply", false).put("pushReceipt", true).put("recoveryKey",key).toString()
            val request = Request.Builder()
                .url("https://new-backend-lovat.vercel.app/api/push/fcm/register")
                .header("Authorization", "Bearer $auth")
                .post(json.toRequestBody("application/json".toMediaType()))
                .build()

                if (prefs.getString("auth","") != auth) return false
                var status=client.newCall(request).execute().use { it.code }
                var systemRegistered = status in 200..299
                if(status==401 && prefs.getString("auth","")==auth) {
                    val renew=NativeDeviceAccess.authorize(Request.Builder().url(NativeDeviceAccess.API+"/push/fcm/native-renew"),account,key)
                        .post(JSONObject().put("token",token).toString().toRequestBody("application/json".toMediaType())).build()
                    status=client.newCall(renew).execute().use { it.code }
                    if(status in 200..299 && prefs.getString("auth","")==auth) {
                        val mode = NativeDeviceAccess.authorize(Request.Builder().url(NativeDeviceAccess.API+"/chat/native-notification-mode"),account,key)
                            .post("{}".toRequestBody("application/json".toMediaType())).build()
                        status = client.newCall(mode).execute().use { it.code }
                        systemRegistered = status in 200..299
                    }
                }
                context.getSharedPreferences("rm_push_health",Context.MODE_PRIVATE).edit()
                    .putInt("registration_http",status).putLong("registration_checked",System.currentTimeMillis()).apply()
                if (systemRegistered && prefs.getString("auth","")==auth) {
                        prefs.edit()
                            .putBoolean("registered_system_chat_v2",systemRegistered)
                            .putString("registered_fcm_token", token)
                            .putString("registered_auth", auth)
                            .putString("registered_recovery_key",key)
                            .putLong("registered_reply409_at", System.currentTimeMillis())
                            .apply()
                        ChatRecoveryWorker.enqueue(context)
                    }
                    if (status in 200..299 && NativeDeviceAccess.key(context,account)!=key)
                        NativeRevocationWorker.enqueue(context,account,key)
                    systemRegistered
        }.getOrElse {
            context.getSharedPreferences("rm_push_health",Context.MODE_PRIVATE).edit()
                .putInt("registration_http",0).putLong("registration_checked",System.currentTimeMillis()).apply()
            false
        }
    }
}

class PushRenewWorker(ctx: Context, params: androidx.work.WorkerParameters) : androidx.work.Worker(ctx, params) {
    override fun doWork(): Result {
        val prefs = applicationContext.getSharedPreferences("rm_push", Context.MODE_PRIVATE)
        val auth = prefs.getString("auth", "").orEmpty()
        if (auth.isBlank()) return Result.success()
        val ok = runCatching {
            val token = com.google.android.gms.tasks.Tasks.await(
                com.google.firebase.messaging.FirebaseMessaging.getInstance().token, 25, TimeUnit.SECONDS)
            if (prefs.getString("auth", "") != auth) return Result.success()
            prefs.edit().putString("fcm_token", token).apply()
            FcmRegistration.sync(applicationContext)
        }.getOrDefault(false)
        return if (ok || runAttemptCount >= 4) Result.success() else Result.retry()
    }
}

class PushRegistrationWorker(ctx: Context, params: androidx.work.WorkerParameters) : androidx.work.Worker(ctx, params) {
    override fun doWork(): Result = if (FcmRegistration.sync(applicationContext)) Result.success()
        else if (runAttemptCount < 6) Result.retry() else Result.failure()
}

object FcmDelivery {
    fun enqueue(context: Context, data: Map<String,String>) {
        val messageId=data["messageId"].orEmpty()
        if(messageId.isBlank())return
        val request = OneTimeWorkRequestBuilder<FcmDeliveryWorker>()
            .setInputData(workDataOf(*data.map { it.key to it.value }.toTypedArray()))
            .apply { if (android.os.Build.VERSION.SDK_INT >= 31) setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST) }
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork(
            "rm-delivery-${data["recipient"].orEmpty()}-$messageId",
            ExistingWorkPolicy.KEEP,request)
    }
}
