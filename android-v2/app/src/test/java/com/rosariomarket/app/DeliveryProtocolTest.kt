package com.rosariomarket.app
import org.junit.Assert.*
import org.junit.Test

class DeliveryProtocolTest {
    private val account="a".repeat(24)
    private val message="b".repeat(24)
    private val conversation="c".repeat(24)
    @Test fun rejectsAnotherAccountAndInvalidPayload(){
        assertTrue(DeliveryProtocol.belongsTo(account,account,message,conversation))
        assertFalse(DeliveryProtocol.belongsTo(account,"d".repeat(24),message,conversation))
        assertFalse(DeliveryProtocol.belongsTo(account,account,"invalid",conversation))
        assertFalse(DeliveryProtocol.belongsTo("", "", message,conversation))
    }
    @Test fun distinguishesReceiptFromRetry(){
        assertTrue(DeliveryProtocol.confirmed(204))
        assertFalse(DeliveryProtocol.confirmed(500))
        assertTrue(DeliveryProtocol.permanentFailure(403))
        assertFalse(DeliveryProtocol.permanentFailure(429))
        assertFalse(DeliveryProtocol.permanentFailure(0))
    }
    @Test fun neverDismissesUnreadOrNewlyArrivedNotification(){
        assertTrue(DeliveryProtocol.shouldDismiss(message,100,200,emptySet()))
        assertFalse(DeliveryProtocol.shouldDismiss(message,300,200,emptySet()))
        assertFalse(DeliveryProtocol.shouldDismiss(message,100,200,setOf(message)))
        assertFalse(DeliveryProtocol.shouldDismiss("",100,200,emptySet()))
    }
}
