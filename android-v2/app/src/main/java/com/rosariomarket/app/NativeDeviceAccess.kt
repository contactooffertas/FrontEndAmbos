package com.rosariomarket.app

import android.content.Context
import okhttp3.Request
import java.security.SecureRandom

/** Device-only recovery credential; never used for normal account endpoints. */
object NativeDeviceAccess {
    const val API = "https://new-backend-lovat.vercel.app/api"
    private fun prefs(context: Context) = context.getSharedPreferences("rm_push", Context.MODE_PRIVATE)

    @Synchronized fun key(context: Context, account: String, create: Boolean = false): String {
        if (account.isBlank()) return ""
        val p = prefs(context)
        if (ChatDelivery.accountId(p.getString("auth", "").orEmpty()) != account) return ""
        val existing = p.getString("recovery_key", "").orEmpty()
        if (p.getString("recovery_account", "") == account && existing.length == 64) return existing
        if (!create) return ""
        val bytes = ByteArray(32).also { SecureRandom().nextBytes(it) }
        val generated = bytes.joinToString("") { "%02x".format(it.toInt() and 255) }
        p.edit().putString("recovery_account", account).putString("recovery_key", generated).commit()
        return generated
    }

    fun authorize(builder: Request.Builder, account: String, key: String): Request.Builder =
        builder.header("X-RM-Recipient",account).header("X-RM-Device-Key",key)
}

/** Queued revocation also works if logout happens while offline. */
class NativeRevocationWorker(ctx: Context, params: androidx.work.WorkerParameters) : androidx.work.Worker(ctx,params) {
    companion object {
        fun enqueue(ctx: Context, account: String, key: String) {
            if(account.isBlank() || key.isBlank())return
            val work=androidx.work.OneTimeWorkRequest.Builder(NativeRevocationWorker::class.java)
                .setInputData(androidx.work.workDataOf("account" to account,"key" to key))
                .setConstraints(androidx.work.Constraints.Builder().setRequiredNetworkType(androidx.work.NetworkType.CONNECTED).build())
                .build()
            androidx.work.WorkManager.getInstance(ctx).enqueue(work)
        }
    }
    override fun doWork(): Result {
        val account=inputData.getString("account").orEmpty()
        val key=inputData.getString("key").orEmpty()
        if(account.isBlank() || key.isBlank())return Result.failure()
        val req=NativeDeviceAccess.authorize(Request.Builder().url(NativeDeviceAccess.API+"/push/fcm/native-unregister"),account,key).delete().build()
        return try {
            okhttp3.OkHttpClient.Builder().callTimeout(15,java.util.concurrent.TimeUnit.SECONDS).build().newCall(req).execute().use {
                if(it.isSuccessful || it.code==401 || it.code==404) Result.success() else Result.retry()
            }
        } catch(_:Exception) { Result.retry() }
    }
}
