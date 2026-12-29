package com.rosariomarket.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.app.NotificationCompat
import androidx.core.app.Person

object NotificationHelper {
    private const val SITE_ORIGIN = "https://www.rosariomarket.com.ar"
    const val CHANNEL = "rm_notifications_v398"
    private const val GROUP = "rm-notifications"
    private const val SUMMARY_ID = 396000
    const val EXTRA_NOTIFICATION_ID = "rm_notification_id"

    const val NEARBY = "rm_nearby_300"
    fun nearbyEnabled(context: Context): Boolean {
        createChannel(context)
        val manager = context.getSystemService(NotificationManager::class.java)
        return manager.areNotificationsEnabled() && listOf(CHANNEL, NEARBY).all {
            (manager.getNotificationChannel(it)?.importance ?: 0) > 0
        }
    }

    fun createChannel(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java)
        val prefs = context.getSharedPreferences("rm_notifications", Context.MODE_PRIVATE)
        if (!prefs.getBoolean("migrated_v398", false)) {
            manager.cancelAll()
            manager.deleteNotificationChannel("rm_notifications_v397")
            manager.deleteNotificationChannel("rm_notifications_v396")
            manager.deleteNotificationChannel("rm_chat_messages")
            manager.deleteNotificationChannel("rm_chat_messages_v2")
            prefs.edit().putBoolean("migrated_v398", true).apply()
        }
        manager.createNotificationChannel(NotificationChannel(NEARBY, "Negocios que seguís a 300 m", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Avisos cuando entrás en la zona de una tienda que seguís"
            setShowBadge(true)
        })
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL, "Notificaciones de Rosario Market", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Mensajes, pedidos, ofertas y avisos de Rosario Market"
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 220, 100, 220)
                enableLights(true)
                lightColor = 0xFFF97316.toInt()
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                setShowBadge(true)
            }
        )
    }

    fun showNearby(context: Context, businessId: String, businessName: String, address: String) {
        val body = if (address.isBlank()) "Estás a menos de 300 m. Tocá para conocerlo." else "A menos de 300 m · $address"
        show(context, "📍 $businessName está cerca tuyo", body, "/negocio/$businessId", "", "", currentVisibleCount(context) + 1, "nearby_business", "nearby-$businessId", "")
    }

    fun show(
        context: Context,
        title: String,
        body: String,
        url: String,
        conversationId: String,
        messageId: String,
        badgeCount: Int,
        type: String,
        tag: String,
        imageUrl: String,
        reply: Map<String,String> = emptyMap(),
    ) {
        createChannel(context)
        val target = normalizeTargetUrl(url, conversationId)
        val stableKey = messageId.ifBlank { tag.ifBlank { "$type-$target-" + System.currentTimeMillis() } }
        val receipt = reply["receipt"].orEmpty()
        val isChat = type == "chat_message" || type == "group_message"
        val notificationId = if (isChat && messageId.isNotBlank()) stableKey.hashCode() else (stableKey + java.util.UUID.randomUUID()).hashCode()
        val open = Intent(context, MainActivity::class.java)
            .putExtra("url", target)
            .putExtra(EXTRA_NOTIFICATION_ID, notificationId)
            .putExtra("rm_notification_tag",if(isChat && messageId.isNotBlank()) messageId else receipt)
            .putExtra("rm_badge_count", badgeCount)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val pending = PendingIntent.getActivity(context, notificationId, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

        val builder = MarketAlerts.notification(context,type)
            .setSmallIcon(R.drawable.ic_rm_notification)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(if (type == "chat_message" || type == "group_message") NotificationCompat.CATEGORY_MESSAGE else NotificationCompat.CATEGORY_SOCIAL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .setNumber(1)
            .addExtras(android.os.Bundle().apply {
                if(isChat) { putString("rm_message_id",messageId); putString("rm_conversation_id",conversationId) }
            })
            .setOnlyAlertOnce(isChat)

        if (reply.containsKey("recipient") && (reply.containsKey("wantedId") || ((type == "chat_message" || type == "group_message") && conversationId.isNotBlank()))) {
            val input = androidx.core.app.RemoteInput.Builder("answer")
                .setLabel("Escribí tu respuesta").build()
            val action = Intent(context, WantedReplyReceiver::class.java)
                .setAction("com.rosariomarket.app.REPLY.$notificationId")
                .putExtra("id", notificationId)
                .putExtra("receipt", if(isChat && messageId.isNotBlank()) messageId else receipt)
                .putExtra("conversation", conversationId)
                .putExtra("wanted", reply["wantedId"].orEmpty())
                .putExtra("seller", reply["seller"].orEmpty())
                .putExtra("recipient", reply["recipient"].orEmpty())
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                (if (android.os.Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
            val send = PendingIntent.getBroadcast(context, notificationId, action, flags)
            builder.setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .addAction(NotificationCompat.Action.Builder(R.drawable.ic_rm_notification, "Responder", send)
                    .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY).addRemoteInput(input).setAuthenticationRequired(true).build())
        }

        if (type == "chat_message" || type == "group_message") {
            val sender = Person.Builder().setName(title).build()
            builder.setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            builder.setStyle(NotificationCompat.MessagingStyle(Person.Builder().setName("Vos").build()).addMessage(body, System.currentTimeMillis(), sender))
        }

        val manager = context.getSystemService(NotificationManager::class.java)
        if (isChat && messageId.isNotBlank()) manager.notify(messageId,0,builder.build())
        else if (receipt.isBlank()) manager.notify(notificationId, builder.build())
        else manager.notify(receipt, 0, builder.setOnlyAlertOnce(true).build())

    }

    private fun chatMessageId(entry: android.service.notification.StatusBarNotification): String =
        entry.notification.extras.getString("rm_message_id").orEmpty().ifBlank {
            entry.tag.orEmpty().takeIf { Regex("[a-f0-9]{24}").matches(it) }.orEmpty()
        }

    fun reconcileChat(context: Context, unread: Set<String>, snapshotAt: Long) {
        val manager=context.getSystemService(NotificationManager::class.java)
        val account=ChatDelivery.accountId(context.getSharedPreferences("rm_push",Context.MODE_PRIVATE).getString("auth","").orEmpty())
        val known=context.getSharedPreferences("rm_chat_delivered",Context.MODE_PRIVATE)
        manager.activeNotifications.forEach { entry ->
            val msg=chatMessageId(entry)
            if(entry.notification.extras.getString("rm_message_id").isNullOrBlank() && !known.contains("$account:$msg")) return@forEach
            if(DeliveryProtocol.shouldDismiss(msg,entry.postTime,snapshotAt,unread)) manager.cancel(entry.tag,entry.id)
        }
    }

    fun clearMessages(context: Context, ids: Set<String>) {
        if(ids.isEmpty())return
        val manager=context.getSystemService(NotificationManager::class.java)
        manager.activeNotifications.forEach { entry ->
            if(chatMessageId(entry) in ids) manager.cancel(entry.tag,entry.id)
        }
    }

    fun clearAll(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.cancelAll()
    }

    fun opened(context: Context, intent: Intent?) {
        val id = intent?.getIntExtra(EXTRA_NOTIFICATION_ID, Int.MIN_VALUE) ?: Int.MIN_VALUE
        val manager = context.getSystemService(NotificationManager::class.java)
        if (id == Int.MIN_VALUE) return
        val tag=intent?.getStringExtra("rm_notification_tag").orEmpty()
        if(tag.isBlank()) manager.cancel(id) else manager.cancel(tag,0)
        intent?.removeExtra(EXTRA_NOTIFICATION_ID)
    }

    /** Convierte cualquier ruta recibida por FCM en una URL web válida. */
    fun normalizeTargetUrl(rawUrl: String?, conversationId: String = ""): String {
        var value = rawUrl.orEmpty().trim()

        // Versiones anteriores podían recibir/guardar file:///chatpage%3F...
        // y WebView intentaba abrir un archivo local inexistente.
        if (value.startsWith("file://", ignoreCase = true)) {
            value = value.substring(7).trimStart('/')
        }
        value = runCatching { Uri.decode(value) }.getOrDefault(value)

        if (value.isBlank() || value == "/") {
            value = if (conversationId.isNotBlank()) {
                "/chatpage?conversationId=${Uri.encode(conversationId)}"
            } else "/"
        }

        if (value.startsWith("http://", true) || value.startsWith("https://", true)) {
            val parsed = runCatching { Uri.parse(value) }.getOrNull()
            if (parsed?.host.equals("rosariomarket.com.ar", true) ||
                parsed?.host.equals("www.rosariomarket.com.ar", true)) return value
            return SITE_ORIGIN
        }

        return "$SITE_ORIGIN/${value.trimStart('/')}"
    }

    private fun currentVisibleCount(context: Context): Int {
        val manager = context.getSystemService(NotificationManager::class.java)
        return manager.activeNotifications.count { it.id != SUMMARY_ID }
    }

}
