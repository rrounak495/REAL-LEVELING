package com.realleveling.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

class TaskAlarmReceiver : BroadcastReceiver() {
  companion object {
    const val ALARM_CHANNEL_ID = "real_leveling_alarms_v1"
    private const val ALARM_CHANNEL_NAME = "Task Phone Alarms"
  }

  private fun ensureAlarmChannel(
    notificationManager: NotificationManager,
    channelId: String,
    channelName: String,
    alarmUri: Uri,
    accentColor: Int
  ) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val existing = notificationManager.getNotificationChannel(channelId)
      if (existing != null) return

      val audioAttrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

      val channel = NotificationChannel(
        channelId,
        channelName,
        NotificationManager.IMPORTANCE_HIGH
      ).apply {
        description = "High-priority phone alarms for scheduled Real Leveling tasks"
        enableLights(true)
        lightColor = accentColor
        enableVibration(true)
        vibrationPattern = longArrayOf(0, 600, 300, 600, 300, 600)
        if (alarmUri != Uri.EMPTY) {
          setSound(alarmUri, audioAttrs)
        }
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        setBypassDnd(true)
      }
      notificationManager.createNotificationChannel(channel)
    }
  }

  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != TaskAlarmScheduler.ACTION_TRIGGER_TASK_ALARM) return

    val taskId = intent.getStringExtra(TaskAlarmScheduler.EXTRA_TASK_ID) ?: return
    val stored = TaskAlarmStorage.getByTaskId(context, taskId)
    val title = stored?.title
      ?: intent.getStringExtra(TaskAlarmScheduler.EXTRA_TITLE)
      ?: "Task Alarm"
    val hour = stored?.hour ?: intent.getIntExtra(TaskAlarmScheduler.EXTRA_HOUR, 8)
    val minute = stored?.minute ?: intent.getIntExtra(TaskAlarmScheduler.EXTRA_MINUTE, 0)
    val repeat = stored?.repeat ?: intent.getStringExtra(TaskAlarmScheduler.EXTRA_REPEAT) ?: "once"
    val rawRingtoneUri =
      stored?.ringtoneUri ?: intent.getStringExtra(TaskAlarmScheduler.EXTRA_RINGTONE_URI)
    val storedRingtoneTitle =
      stored?.ringtoneTitle ?: intent.getStringExtra(TaskAlarmScheduler.EXTRA_RINGTONE_TITLE)

    try {
      val notificationManager =
        context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      if (notificationManager != null) {
        val accentColor = ContextCompat.getColor(context, R.color.notification_icon_color)
        val (resolvedAlarmUri, isCustomRingtone) =
          TaskAlarmStorage.resolvePlayableRingtoneUri(context, rawRingtoneUri)

        if (isCustomRingtone) {
          try {
            context.grantUriPermission(
              "com.android.systemui",
              resolvedAlarmUri,
              Intent.FLAG_GRANT_READ_URI_PERMISSION
            )
          } catch (_: Exception) {
          }
        }

        val channelId = if (isCustomRingtone) {
          TaskAlarmStorage.channelIdForRingtone(resolvedAlarmUri.toString())
        } else {
          ALARM_CHANNEL_ID
        }
        val channelName = if (isCustomRingtone && !storedRingtoneTitle.isNullOrBlank()) {
          "$ALARM_CHANNEL_NAME ($storedRingtoneTitle)"
        } else {
          ALARM_CHANNEL_NAME
        }

        ensureAlarmChannel(
          notificationManager = notificationManager,
          channelId = channelId,
          channelName = channelName,
          alarmUri = resolvedAlarmUri,
          accentColor = accentColor
        )
        val notifId = TaskAlarmStorage.requestCodeForTask(taskId)

        val openAppIntent = Intent(context.applicationContext, MainActivity::class.java).apply {
          flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val openPendingIntent = PendingIntent.getActivity(
          context.applicationContext,
          notifId + 2,
          openAppIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val dismissIntent = Intent(context.applicationContext, TaskAlarmDismissReceiver::class.java).apply {
          action = TaskAlarmScheduler.ACTION_DISMISS_TASK_ALARM
          putExtra(TaskAlarmScheduler.EXTRA_NOTIFICATION_ID, notifId)
        }
        val dismissPendingIntent = PendingIntent.getBroadcast(
          context.applicationContext,
          notifId + 3,
          dismissIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val largeIconBitmap = BitmapFactory.decodeResource(
          context.resources,
          R.drawable.notification_large_icon
        )

        val notification = NotificationCompat.Builder(context, channelId)
          .setSmallIcon(R.drawable.notification_icon)
          .setLargeIcon(largeIconBitmap)
          .setColor(accentColor)
          .setContentTitle("⏰ Alarm: $title")
          .setContentText("Scheduled Real Leveling task alarm is ringing")
          .setCategory(NotificationCompat.CATEGORY_ALARM)
          .setPriority(NotificationCompat.PRIORITY_MAX)
          .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
          .apply {
            if (resolvedAlarmUri != Uri.EMPTY) {
              setSound(resolvedAlarmUri)
            }
          }
          .setVibrate(longArrayOf(0, 600, 300, 600, 300, 600))
          .setAutoCancel(true)
          .setContentIntent(openPendingIntent)
          .setDeleteIntent(dismissPendingIntent)
          .addAction(0, "Dismiss Alarm", dismissPendingIntent)
          .build().apply {
            flags = flags or Notification.FLAG_INSISTENT
          }

        notificationManager.notify(notifId, notification)
      }
    } catch (_: Exception) {
      // Do not crash receiver if ROM restricts notification posting
    }

    // Handle repeat / cleanup cleanly
    if (repeat == "once") {
      TaskAlarmStorage.remove(context, taskId)
    } else {
      val nextBaseNowMs = maxOf(
        System.currentTimeMillis() + 1500L,
        (stored?.nextTriggerAtMs ?: System.currentTimeMillis()) + 61_000L
      )
      TaskAlarmScheduler.schedule(
        context = context,
        taskId = taskId,
        title = title,
        hour = hour,
        minute = minute,
        repeat = repeat,
        allowInexactFallback =
          (stored?.allowInexactFallback ?: true) || !TaskAlarmScheduler.canScheduleExactAlarms(context),
        ringtoneUri = rawRingtoneUri,
        ringtoneTitle = storedRingtoneTitle,
        nowMs = nextBaseNowMs
      )
    }
  }
}
