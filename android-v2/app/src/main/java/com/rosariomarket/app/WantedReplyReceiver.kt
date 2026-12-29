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

import androidx.work.*


class WantedReplyReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val answer = RemoteInput.getResultsFromIntent(intent)?.getCharSequence("answer")?.toString()?.trim().orEmpty()
        val id = intent.getIntExtra("id", 0)
        val job = OneTimeWorkRequestBuilder<NotificationReplyWorker>()
            .setInputData(workDataOf("id" to id, "receipt" to intent.getStringExtra("receipt").orEmpty(), "answer" to answer.take(601),
                "wanted" to intent.getStringExtra("wanted").orEmpty(),
                "conversation" to intent.getStringExtra("conversation").orEmpty(),
                "seller" to intent.getStringExtra("seller").orEmpty(),
                "recipient" to intent.getStringExtra("recipient").orEmpty(),
                "nonce" to UUID.randomUUID().toString(), "created" to System.currentTimeMillis()))
            .apply { if (android.os.Build.VERSION.SDK_INT >= 31) setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST) }
            .setBackoffCriteria(BackoffPolicy.LINEAR, 10, TimeUnit.SECONDS).build()
        val pending = goAsync()
        val op = WorkManager.getInstance(context).enqueueUniqueWork("answer-$id", ExistingWorkPolicy.KEEP, job)
        op.result.addListener(Runnable { pending.finish() }, java.util.concurrent.Executor { it.run() })
    }
}

class NotificationReplyWorker(ctx: Context, params: WorkerParameters) : Worker(ctx, params) {
    override fun doWork(): Result {
        val ctx = applicationContext
        val receipt = inputData.getString("receipt").orEmpty()
        val number = inputData.getInt("id", 0)
        val wanted = inputData.getString("wanted").orEmpty()
        val conversation = inputData.getString("conversation").orEmpty()
        val seller = inputData.getString("seller").orEmpty()
        val recipient = inputData.getString("recipient").orEmpty()
        val text = inputData.getString("answer").orEmpty()
        val chat = wanted.isBlank()
        val target = if (chat) "/chatpage?conversationId=$conversation" else "/busquedas?id=$wanted"
        val manager = ctx.getSystemService(NotificationManager::class.java)
        fun fail(reason: String): Result {
            if (receipt.isEmpty()) manager.cancel(number) else manager.cancel(receipt,0)
            NotificationHelper.show(ctx, "Revisá la respuesta", reason, target, "", "", 1, "error", "error-$number", "")
            return Result.failure()
        }
        if (text.length !in 1..600) return fail("Escribí entre 1 y 600 caracteres desde el chat.")
        val auth = ctx.getSharedPreferences("rm_push", Context.MODE_PRIVATE).getString("auth", "").orEmpty()
        if (auth.isBlank()) return fail("Iniciá sesión para responder.")
        val ids = if (chat) listOf(recipient,conversation) else listOf(recipient,seller,wanted)
        if (!ids.all { Regex("[a-f0-9]{24}").matches(it) }) return fail("Abrí el chat para responder.")
        if (System.currentTimeMillis()-inputData.getLong("created",0L)>300000L) return fail("Verificá la conexión y el chat antes de volver a enviar.")
        val json = JSONObject().put("replyAs", recipient).put("text", text)
        if (chat) json.put("conversationId",conversation).put("inlineNonce",inputData.getString("nonce").orEmpty())
        else json.put("seller",seller).put("nonce",id.toString())
        val path = if (chat) "chat/messages" else "wanted/$wanted/messages"
        val request = Request.Builder()
            .url("https://new-backend-lovat.vercel.app/api/$path")
            .header("Authorization", "Bearer $auth")
            .post(json.toString().toRequestBody("application/json".toMediaType())).build()
        val code = try {
            OkHttpClient.Builder().callTimeout(25, TimeUnit.SECONDS).build()
                .newCall(request).execute().use { it.code }
        } catch (_: java.io.IOException) { 0 }
        if (code in 200..299) {
            if (receipt.isEmpty()) manager.cancel(number) else manager.cancel(receipt,0)
            return Result.success()
        }
        if ((code == 0 || code >= 500 || code == 429 || code == 408) && runAttemptCount < 3) return Result.retry()
        return fail(when(code) {
            401,403 -> "Revisá tu sesión y los permisos del chat."
            404,409 -> "La conversación puede haber vencido o cerrado."
            else -> "No pudimos confirmar el envío. Revisá la conversación."
        })
    }
}
