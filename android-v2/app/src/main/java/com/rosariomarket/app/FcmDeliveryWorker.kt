package com.rosariomarket.app

import android.content.Context
import androidx.work.Worker
import androidx.work.WorkerParameters
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/** Receipt means this device has received the payload, not that the user read it. */
object DeliveryReceipt {
    private val client = OkHttpClient.Builder().callTimeout(3, TimeUnit.SECONDS).build()
    fun confirm(ctx: Context, data: Map<String,String>): Int {
        val prefs = ctx.getSharedPreferences("rm_push",Context.MODE_PRIVATE)
        val auth = prefs.getString("auth","").orEmpty()
        val id = data["messageId"].orEmpty()
        val account = ChatDelivery.accountId(auth)
        val recipient = data["recipient"].orEmpty().ifBlank { account }
        if (account.isBlank() || account != recipient || !Regex("[a-f0-9]{24}").matches(id)) return 403
        val jsonType = "application/json".toMediaType()
        val proof = data["deliveryProof"].orEmpty()
        if (proof.isNotBlank()) {
            val body = JSONObject().put("recipient",recipient).put("messageId",id)
                .put("deviceId",data["deviceId"]).put("deliveryExpiresAt",data["deliveryExpiresAt"]).put("deliveryProof",proof)
            val req = Request.Builder().url(NativeDeviceAccess.API + "/chat/push-delivery")
                .post(body.toString().toRequestBody(jsonType)).build()
            val status = runCatching { client.newCall(req).execute().use { it.code } }.getOrDefault(0)
            if (status in 200..299 || status == 0 || status >= 500 || status == 429) return status
            // A stale proof can still be acknowledged with the current valid session.
            if (status != 403 && status != 404) return status
        }
        if (prefs.getString("auth","") != auth) return 403
        val req = Request.Builder().url(NativeDeviceAccess.API + "/chat/messages/$id/delivered")
            .header("Authorization","Bearer $auth").post("{}".toRequestBody(jsonType)).build()
        return runCatching { client.newCall(req).execute().use { it.code } }.getOrDefault(0)
    }
}

class FcmDeliveryWorker(appContext: Context, params: WorkerParameters) : Worker(appContext, params) {
    override fun doWork(): Result {
        val data = inputData.keyValueMap.mapValues { it.value.toString() }
        val status=DeliveryReceipt.confirm(applicationContext,data)
        return when {
            DeliveryProtocol.confirmed(status) -> Result.success()
            DeliveryProtocol.permanentFailure(status) -> Result.failure()
            else -> if (runAttemptCount < 12) Result.retry() else Result.failure()
        }
    }
}
