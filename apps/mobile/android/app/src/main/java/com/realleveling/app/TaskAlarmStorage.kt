package com.realleveling.app

import android.content.Context
import android.media.RingtoneManager
import android.net.Uri
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.util.Calendar

data class StoredTaskAlarm(
  val taskId: String,
  val title: String,
  val hour: Int,
  val minute: Int,
  val repeat: String, // "once" | "daily" | "weekdays"
  val nextTriggerAtMs: Long,
  val exact: Boolean,
  val allowInexactFallback: Boolean,
  val ringtoneUri: String? = null,
  val ringtoneTitle: String? = null,
)

object TaskAlarmStorage {
  private const val PREFS_NAME = "real_leveling_task_alarms"
  private const val KEY_ALARMS = "scheduled_alarms_v1"

  fun requestCodeForTask(taskId: String): Int {
    val rawHash = taskId.hashCode() and 0x7fffffff
    // Reserve 4 non-overlapping slots [base..base+3] per task above request code 60000
    return 60000 + (rawHash % 50000000) * 4
  }

  fun defaultAlarmUri(context: Context): Uri {
    return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      ?: Uri.EMPTY
  }

  fun isRingtoneUriReadable(context: Context, uri: Uri): Boolean {
    if (uri == Uri.EMPTY) return false
    return try {
      context.contentResolver.openAssetFileDescriptor(uri, "r")?.use { true } ?: false
    } catch (_: Exception) {
      false
    }
  }

  /**
   * Resolves a stored ringtone URI safely for alarm playback.
   * Returns Pair(playableUri, isCustomNonDefault).
   * Falls back cleanly to the device default alarm sound if null, invalid, or revoked.
   */
  fun resolvePlayableRingtoneUri(context: Context, rawUri: String?): Pair<Uri, Boolean> {
    val fallback = defaultAlarmUri(context)
    val cleanRaw = rawUri?.trim()?.takeIf { it.isNotEmpty() } ?: return Pair(fallback, false)

    val parsed = try {
      Uri.parse(cleanRaw)
    } catch (_: Exception) {
      return Pair(fallback, false)
    }

    if (parsed == fallback || parsed == Settings.System.DEFAULT_ALARM_ALERT_URI) {
      return Pair(fallback, false)
    }

    return if (isRingtoneUriReadable(context, parsed)) {
      Pair(parsed, true)
    } else {
      Pair(fallback, false)
    }
  }

  fun resolveRingtoneTitle(context: Context, uri: Uri): String? {
    if (uri == Uri.EMPTY) return null
    return try {
      val ringtone = RingtoneManager.getRingtone(context, uri)
      ringtone?.getTitle(context)?.trim()?.takeIf { it.isNotEmpty() }
    } catch (_: Exception) {
      null
    }
  }

  fun channelIdForRingtone(uriString: String): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(uriString.toByteArray(Charsets.UTF_8))
    val shortHex = digest.take(6).joinToString("") { "%02x".format(it) }
    return "real_leveling_alarm_custom_$shortHex"
  }

  fun computeNextAlarmTriggerMillis(
    hour: Int,
    minute: Int,
    repeat: String,
    nowMs: Long = System.currentTimeMillis()
  ): Long {
    val safeHour = hour.coerceIn(0, 23)
    val safeMinute = minute.coerceIn(0, 59)

    val target = Calendar.getInstance().apply {
      timeInMillis = nowMs
      set(Calendar.HOUR_OF_DAY, safeHour)
      set(Calendar.MINUTE, safeMinute)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }

    if (target.timeInMillis <= nowMs) {
      target.add(Calendar.DAY_OF_YEAR, 1)
    }

    if (repeat == "weekdays") {
      val dayOfWeek = target.get(Calendar.DAY_OF_WEEK)
      if (dayOfWeek == Calendar.SATURDAY) {
        target.add(Calendar.DAY_OF_YEAR, 2)
      } else if (dayOfWeek == Calendar.SUNDAY) {
        target.add(Calendar.DAY_OF_YEAR, 1)
      }
    }

    return target.timeInMillis
  }

  private fun serialize(alarm: StoredTaskAlarm): JSONObject {
    return JSONObject().apply {
      put("taskId", alarm.taskId)
      put("title", alarm.title)
      put("hour", alarm.hour)
      put("minute", alarm.minute)
      put("repeat", alarm.repeat)
      put("nextTriggerAtMs", alarm.nextTriggerAtMs)
      put("exact", alarm.exact)
      put("allowInexactFallback", alarm.allowInexactFallback)
      if (!alarm.ringtoneUri.isNullOrBlank()) {
        put("ringtoneUri", alarm.ringtoneUri)
      }
      if (!alarm.ringtoneTitle.isNullOrBlank()) {
        put("ringtoneTitle", alarm.ringtoneTitle)
      }
    }
  }

  private fun deserialize(obj: JSONObject): StoredTaskAlarm? {
    val taskId = obj.optString("taskId", "")
    if (taskId.isBlank()) return null
    val uri = obj.optString("ringtoneUri", "").trim().ifBlank { null }
    val title = obj.optString("ringtoneTitle", "").trim().ifBlank { null }
    return StoredTaskAlarm(
      taskId = taskId,
      title = obj.optString("title", "Task Alarm"),
      hour = obj.optInt("hour", 8).coerceIn(0, 23),
      minute = obj.optInt("minute", 0).coerceIn(0, 59),
      repeat = obj.optString("repeat", "once"),
      nextTriggerAtMs = obj.optLong("nextTriggerAtMs", 0L),
      exact = obj.optBoolean("exact", true),
      allowInexactFallback = obj.optBoolean("allowInexactFallback", false),
      ringtoneUri = uri,
      ringtoneTitle = title,
    )
  }

  @Synchronized
  fun getAll(context: Context): List<StoredTaskAlarm> {
    val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val raw = prefs.getString(KEY_ALARMS, null) ?: return emptyList()
    return try {
      val arr = JSONArray(raw)
      val out = mutableListOf<StoredTaskAlarm>()
      for (i in 0 until arr.length()) {
        val obj = arr.optJSONObject(i) ?: continue
        deserialize(obj)?.let { out.add(it) }
      }
      out
    } catch (_: Exception) {
      emptyList()
    }
  }

  @Synchronized
  fun getByTaskId(context: Context, taskId: String): StoredTaskAlarm? {
    return getAll(context).firstOrNull { it.taskId == taskId }
  }

  @Synchronized
  fun upsert(context: Context, alarm: StoredTaskAlarm) {
    val existing = getAll(context).filterNot { it.taskId == alarm.taskId }.toMutableList()
    existing.add(alarm)
    saveAll(context, existing)
  }

  @Synchronized
  fun remove(context: Context, taskId: String) {
    val filtered = getAll(context).filterNot { it.taskId == taskId }
    saveAll(context, filtered)
  }

  private fun saveAll(context: Context, alarms: List<StoredTaskAlarm>) {
    val arr = JSONArray()
    alarms.forEach { arr.put(serialize(it)) }
    val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit().putString(KEY_ALARMS, arr.toString()).apply()
  }
}
