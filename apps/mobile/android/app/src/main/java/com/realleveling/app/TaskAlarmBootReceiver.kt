package com.realleveling.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class TaskAlarmBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (action == Intent.ACTION_BOOT_COMPLETED ||
      action == Intent.ACTION_MY_PACKAGE_REPLACED ||
      action == Intent.ACTION_TIME_CHANGED ||
      action == Intent.ACTION_TIMEZONE_CHANGED
    ) {
      val pendingResult = goAsync()
      val appContext = context.applicationContext
      Thread {
        try {
          TaskAlarmScheduler.rescheduleAllPersistedAlarms(appContext)
        } catch (_: Exception) {
          // Never crash system boot receiver on storage or alarm limit errors
        } finally {
          pendingResult.finish()
        }
      }.start()
    }
  }
}
