package com.realleveling.app

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build

data class ScheduleAlarmResult(
  val scheduled: Boolean,
  val exact: Boolean,
  val nextTriggerAtMs: Long,
  val reason: String? = null,
)

object TaskAlarmScheduler {
  const val ACTION_TRIGGER_TASK_ALARM = "com.realleveling.app.ACTION_TRIGGER_TASK_ALARM"
  const val ACTION_DISMISS_TASK_ALARM = "com.realleveling.app.ACTION_DISMISS_TASK_ALARM"
  const val EXTRA_TASK_ID = "extra_task_id"
  const val EXTRA_TITLE = "extra_title"
  const val EXTRA_HOUR = "extra_hour"
  const val EXTRA_MINUTE = "extra_minute"
  const val EXTRA_REPEAT = "extra_repeat"
  const val EXTRA_NOTIFICATION_ID = "extra_notification_id"
  const val EXTRA_RINGTONE_URI = "extra_ringtone_uri"
  const val EXTRA_RINGTONE_TITLE = "extra_ringtone_title"

  fun canScheduleExactAlarms(context: Context): Boolean {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      alarmManager.canScheduleExactAlarms()
    } else {
      true
    }
  }

  private fun buildTriggerIntent(
    context: Context,
    taskId: String,
    title: String,
    hour: Int,
    minute: Int,
    repeat: String,
    ringtoneUri: String? = null,
    ringtoneTitle: String? = null,
  ): Intent {
    return Intent(context.applicationContext, TaskAlarmReceiver::class.java).apply {
      action = ACTION_TRIGGER_TASK_ALARM
      putExtra(EXTRA_TASK_ID, taskId)
      putExtra(EXTRA_TITLE, title)
      putExtra(EXTRA_HOUR, hour)
      putExtra(EXTRA_MINUTE, minute)
      putExtra(EXTRA_REPEAT, repeat)
      if (!ringtoneUri.isNullOrBlank()) {
        putExtra(EXTRA_RINGTONE_URI, ringtoneUri)
      }
      if (!ringtoneTitle.isNullOrBlank()) {
        putExtra(EXTRA_RINGTONE_TITLE, ringtoneTitle)
      }
    }
  }

  fun schedule(
    context: Context,
    taskId: String,
    title: String,
    hour: Int,
    minute: Int,
    repeat: String,
    allowInexactFallback: Boolean,
    ringtoneUri: String? = null,
    ringtoneTitle: String? = null,
    nowMs: Long = System.currentTimeMillis()
  ): ScheduleAlarmResult {
    if (taskId.isBlank() || hour !in 0..23 || minute !in 0..59) {
      return ScheduleAlarmResult(
        scheduled = false,
        exact = false,
        nextTriggerAtMs = 0L,
        reason = "INVALID_ALARM_INPUT"
      )
    }

    val normalizedRepeat = when (repeat) {
      "daily", "weekdays", "once" -> repeat
      else -> "once"
    }

    val cleanRingtoneUri = ringtoneUri?.trim()?.ifBlank { null }
    val cleanRingtoneTitle = if (cleanRingtoneUri != null) {
      ringtoneTitle?.trim()?.ifBlank { null }
    } else {
      null
    }

    if (cleanRingtoneUri != null) {
      try {
        val parsedUri = Uri.parse(cleanRingtoneUri)
        context.grantUriPermission(
          "com.android.systemui",
          parsedUri,
          Intent.FLAG_GRANT_READ_URI_PERMISSION
        )
      } catch (_: Exception) {
        // Non-fatal; NotificationChannel playback validation handles fallback safely
      }
    }

    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
      ?: return ScheduleAlarmResult(
        scheduled = false,
        exact = false,
        nextTriggerAtMs = 0L,
        reason = "ALARM_SERVICE_UNAVAILABLE"
      )

    val exactAllowed = canScheduleExactAlarms(context)
    if (!exactAllowed && !allowInexactFallback) {
      return ScheduleAlarmResult(
        scheduled = false,
        exact = false,
        nextTriggerAtMs = 0L,
        reason = "EXACT_ALARM_PERMISSION_REQUIRED"
      )
    }

    return try {
      // Cancel any existing PendingIntent for this task first to strictly avoid duplicate alarms
      cancelPendingIntentOnly(context, alarmManager, taskId)

      val triggerAtMs = TaskAlarmStorage.computeNextAlarmTriggerMillis(
        hour = hour,
        minute = minute,
        repeat = normalizedRepeat,
        nowMs = nowMs
      )
      val reqCode = TaskAlarmStorage.requestCodeForTask(taskId)
      val triggerIntent = buildTriggerIntent(
        context,
        taskId,
        title,
        hour,
        minute,
        normalizedRepeat,
        cleanRingtoneUri,
        cleanRingtoneTitle
      )
      val pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      val triggerPendingIntent = PendingIntent.getBroadcast(
        context.applicationContext,
        reqCode,
        triggerIntent,
        pendingFlags
      )

      if (exactAllowed) {
        val showActivityIntent = Intent(context.applicationContext, MainActivity::class.java).apply {
          flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val showPendingIntent = PendingIntent.getActivity(
          context.applicationContext,
          reqCode + 1,
          showActivityIntent,
          pendingFlags
        )
        val clockInfo = AlarmManager.AlarmClockInfo(triggerAtMs, showPendingIntent)
        alarmManager.setAlarmClock(clockInfo, triggerPendingIntent)

        TaskAlarmStorage.upsert(
          context,
          StoredTaskAlarm(
            taskId = taskId,
            title = title,
            hour = hour,
            minute = minute,
            repeat = normalizedRepeat,
            nextTriggerAtMs = triggerAtMs,
            exact = true,
            allowInexactFallback = allowInexactFallback,
            ringtoneUri = cleanRingtoneUri,
            ringtoneTitle = cleanRingtoneTitle,
          )
        )
        ScheduleAlarmResult(scheduled = true, exact = true, nextTriggerAtMs = triggerAtMs)
      } else {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, triggerPendingIntent)
        TaskAlarmStorage.upsert(
          context,
          StoredTaskAlarm(
            taskId = taskId,
            title = title,
            hour = hour,
            minute = minute,
            repeat = normalizedRepeat,
            nextTriggerAtMs = triggerAtMs,
            exact = false,
            allowInexactFallback = true,
            ringtoneUri = cleanRingtoneUri,
            ringtoneTitle = cleanRingtoneTitle,
          )
        )
        ScheduleAlarmResult(scheduled = true, exact = false, nextTriggerAtMs = triggerAtMs)
      }
    } catch (sec: SecurityException) {
      ScheduleAlarmResult(
        scheduled = false,
        exact = false,
        nextTriggerAtMs = 0L,
        reason = sec.message ?: "EXACT_ALARM_SECURITY_EXCEPTION"
      )
    } catch (ex: Exception) {
      ScheduleAlarmResult(
        scheduled = false,
        exact = false,
        nextTriggerAtMs = 0L,
        reason = ex.message ?: "ALARM_SCHEDULE_FAILED"
      )
    }
  }

  private fun cancelPendingIntentOnly(context: Context, alarmManager: AlarmManager, taskId: String) {
    val reqCode = TaskAlarmStorage.requestCodeForTask(taskId)
    val intent = Intent(context.applicationContext, TaskAlarmReceiver::class.java).apply {
      action = ACTION_TRIGGER_TASK_ALARM
    }
    val existingPi = PendingIntent.getBroadcast(
      context.applicationContext,
      reqCode,
      intent,
      PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
    )
    if (existingPi != null) {
      alarmManager.cancel(existingPi)
      existingPi.cancel()
    }
  }

  fun cancel(context: Context, taskId: String) {
    if (taskId.isBlank()) return
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
    if (alarmManager != null) {
      cancelPendingIntentOnly(context, alarmManager, taskId)
    }
    val notificationManager =
      context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
    notificationManager?.cancel(TaskAlarmStorage.requestCodeForTask(taskId))
    TaskAlarmStorage.remove(context, taskId)
  }

  fun rescheduleAllPersistedAlarms(context: Context) {
    val nowMs = System.currentTimeMillis()
    val stored = TaskAlarmStorage.getAll(context)
    for (alarm in stored) {
      // Discard one-time alarms whose target time has already passed cleanly
      if (alarm.repeat == "once" && alarm.nextTriggerAtMs <= nowMs) {
        TaskAlarmStorage.remove(context, alarm.taskId)
        continue
      }
      schedule(
        context = context,
        taskId = alarm.taskId,
        title = alarm.title,
        hour = alarm.hour,
        minute = alarm.minute,
        repeat = alarm.repeat,
        allowInexactFallback = alarm.allowInexactFallback || !canScheduleExactAlarms(context),
        ringtoneUri = alarm.ringtoneUri,
        ringtoneTitle = alarm.ringtoneTitle,
        nowMs = nowMs
      )
    }
  }
}
