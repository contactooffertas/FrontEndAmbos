package com.rosariomarket.app

import android.content.Context
import androidx.work.Worker
import androidx.work.WorkerParameters

class GeofenceRefreshWorker(appContext: Context, params: WorkerParameters) : Worker(appContext, params) {
    override fun doWork(): Result { return try {
        GeofenceManager.sync(applicationContext)
        Result.success()
    } catch (_: Exception) {
        if (runAttemptCount < 3) Result.retry() else Result.failure()
    } }
}
