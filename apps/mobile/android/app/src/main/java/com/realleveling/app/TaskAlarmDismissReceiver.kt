package com.realleveling.app

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class TaskAlarmDismissReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != TaskAlarmScheduler.ACTION_DISMISS_TASK_ALARM) return
    val notifId = intent.getIntExtra(TaskAlarmScheduler.EXTRA_NOTIFICATION_ID, -1)
    if (notifId == -1) return
    val notificationManager =
      context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
    notificationManager?.cancel(notifId)
  }
}
