package com.rosariomarket.app

/** Pure protocol rules shared by the FCM service and recovery worker. */
object DeliveryProtocol {
    private val id = Regex("[a-f0-9]{24}",RegexOption.IGNORE_CASE)
    fun belongsTo(account:String,recipient:String,messageId:String,conversationId:String):Boolean =
        id.matches(account) && account==recipient && id.matches(messageId) && id.matches(conversationId)
    fun confirmed(status:Int)=status in 200..299
    fun permanentFailure(status:Int)=status in setOf(400,401,403,404)
    fun shouldDismiss(messageId:String,postedAt:Long,snapshotAt:Long,unread:Set<String>):Boolean =
        id.matches(messageId) && postedAt<=snapshotAt && messageId !in unread
}
