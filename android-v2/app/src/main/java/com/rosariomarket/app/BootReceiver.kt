package com.rosariomarket.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            val pending=goAsync()
            Thread {
                try {
                    FcmRegistration.schedule(context)
                    PlayUpdateWorker.schedule(context)
                    val renew=FcmRegistration.renewNow(context)
                    val recovery=ChatRecoveryWorker.enqueue(context)
                    GeofenceManager.invalidateRegistration(context)
                    GeofenceManager.scheduleRefresh(context)
                    GeofenceManager.refresh(context)
                    // Hold the receiver until WorkManager has persisted the work.
                    runCatching { renew.result.get(4,java.util.concurrent.TimeUnit.SECONDS) }
                    runCatching { recovery.result.get(4,java.util.concurrent.TimeUnit.SECONDS) }
                } finally { pending.finish() }
            }.start()
        }
    }
}
