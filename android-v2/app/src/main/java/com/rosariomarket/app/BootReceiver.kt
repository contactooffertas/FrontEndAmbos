package com.rosariomarket.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            FcmRegistration.schedule(context)
            PlayUpdateWorker.schedule(context)
            ChatRecoveryWorker.enqueue(context)
            GeofenceManager.invalidateRegistration(context)
            GeofenceManager.scheduleRefresh(context)
            GeofenceManager.refresh(context)
        }
    }
}
