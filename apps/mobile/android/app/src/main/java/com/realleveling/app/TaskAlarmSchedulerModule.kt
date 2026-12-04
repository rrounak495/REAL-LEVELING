package com.realleveling.app

import android.Manifest
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.text.format.DateFormat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class TaskAlarmSchedulerModule(
  private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

  companion object {
    const val NAME = "TaskAlarmScheduler"
    private const val REQUEST_CODE_RINGTONE_PICKER = 49302
  }

  private val pickerLock = Any()
  @Volatile private var pendingRingtonePromise: Promise? = null

  private val activityEventListener = object : BaseActivityEventListener() {
    override fun onActivityResult(
      activity: Activity,
      requestCode: Int,
      resultCode: Int,
      data: Intent?
    ) {
      if (requestCode != REQUEST_CODE_RINGTONE_PICKER) return

      val promise = synchronized(pickerLock) {
        val current = pendingRingtonePromise
        pendingRingtonePromise = null
        current
      } ?: return

      try {
        if (resultCode != Activity.RESULT_OK) {
          val cancelledMap = Arguments.createMap().apply {
            putBoolean("cancelled", true)
            putNull("uri")
            putNull("title")
            putBoolean("isDefault", false)
          }
          promise.resolve(cancelledMap)
          return
        }

        val pickedUri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, Uri::class.java)
        } else {
          @Suppress("DEPRECATION")
          data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
        }

        val rawDefaultUri = TaskAlarmStorage.defaultAlarmUri(reactContext)
        val defaultUri = if (rawDefaultUri != Uri.EMPTY) rawDefaultUri else null

        val isDefault =
          pickedUri == null ||
            (defaultUri != null && pickedUri == defaultUri) ||
            pickedUri == Settings.System.DEFAULT_ALARM_ALERT_URI

        if (pickedUri != null && !isDefault) {
          val takeFlags =
            (data?.flags ?: 0) and Intent.FLAG_GRANT_READ_URI_PERMISSION
          if (takeFlags != 0) {
            try {
              reactContext.contentResolver.takePersistableUriPermission(pickedUri, takeFlags)
            } catch (_: Exception) {
              // Most system/media ringtones do not expose persistable grants; non-fatal
            }
          }
          try {
            reactContext.grantUriPermission(
              "com.android.systemui",
              pickedUri,
              Intent.FLAG_GRANT_READ_URI_PERMISSION
            )
          } catch (_: Exception) {
          }
        }

        val effectiveUri = if (isDefault) defaultUri else pickedUri
        val resolvedTitle = effectiveUri?.let {
          TaskAlarmStorage.resolveRingtoneTitle(reactContext, it)
        } ?: if (isDefault) "Default" else "Alarm Ringtone"

        val resultMap = Arguments.createMap().apply {
          putBoolean("cancelled", false)
          if (isDefault) {
            putNull("uri")
            putNull("title")
          } else {
            putString("uri", pickedUri.toString())
            putString("title", resolvedTitle)
          }
          putBoolean("isDefault", isDefault)
        }
        promise.resolve(resultMap)
      } catch (e: Exception) {
        promise.reject("RINGTONE_PICKER_RESULT_FAILED", e.message, e)
      }
    }
  }

  init {
    reactContext.addActivityEventListener(activityEventListener)
  }

  override fun getName(): String = NAME

  @ReactMethod
  fun is24HourFormat(promise: Promise) {
    try {
      promise.resolve(DateFormat.is24HourFormat(reactContext))
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun getAlarmPermissionStatus(promise: Promise) {
    try {
      val exactAllowed = TaskAlarmScheduler.canScheduleExactAlarms(reactContext)
      val notificationsGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        ContextCompat.checkSelfPermission(
          reactContext,
          Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED
      } else {
        true
      }

      val map = Arguments.createMap().apply {
        putBoolean("exactAlarmGranted", exactAllowed)
        putBoolean("notificationsGranted", notificationsGranted)
        putInt("sdkInt", Build.VERSION.SDK_INT)
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("PERMISSION_CHECK_FAILED", e.message, e)
    }
  }

  @ReactMethod
  fun openExactAlarmSettings(promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
          data = Uri.parse("package:${reactContext.packageName}")
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(intent)
        promise.resolve(true)
      } else {
        promise.resolve(false)
      }
    } catch (e: Exception) {
      try {
        val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
          data = Uri.parse("package:${reactContext.packageName}")
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(fallback)
        promise.resolve(true)
      } catch (_: Exception) {
        promise.resolve(false)
      }
    }
  }

  @ReactMethod
  fun openRingtonePicker(currentUri: String?, promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Unable to open Android ringtone picker right now.")
      return
    }

    val previousPromise = synchronized(pickerLock) {
      val prev = pendingRingtonePromise
      pendingRingtonePromise = promise
      prev
    }
    previousPromise?.resolve(
      Arguments.createMap().apply {
        putBoolean("cancelled", true)
        putNull("uri")
        putNull("title")
        putBoolean("isDefault", false)
      }
    )

    val rawDefaultUri = TaskAlarmStorage.defaultAlarmUri(reactContext)
    val defaultUri = if (rawDefaultUri != Uri.EMPTY) rawDefaultUri else null

    val existingUri = currentUri
      ?.trim()
      ?.takeIf { it.isNotEmpty() }
      ?.let { runCatching { Uri.parse(it) }.getOrNull() }
      ?: defaultUri

    val pickerIntent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER).apply {
      putExtra(
        RingtoneManager.EXTRA_RINGTONE_TYPE,
        RingtoneManager.TYPE_ALARM or RingtoneManager.TYPE_RINGTONE
      )
      putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Choose Alarm Ringtone")
      putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
      putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
      if (defaultUri != null) {
        putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI, defaultUri)
      }
      if (existingUri != null) {
        putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, existingUri)
      }
    }

    activity.runOnUiThread {
      try {
        activity.startActivityForResult(pickerIntent, REQUEST_CODE_RINGTONE_PICKER)
      } catch (e: ActivityNotFoundException) {
        val cleared = synchronized(pickerLock) {
          if (pendingRingtonePromise === promise) {
            pendingRingtonePromise = null
            true
          } else {
            false
          }
        }
        if (cleared) {
          promise.reject(
            "RINGTONE_PICKER_UNAVAILABLE",
            "System ringtone picker is not available on this device.",
            e
          )
        }
      } catch (e: Exception) {
        val cleared = synchronized(pickerLock) {
          if (pendingRingtonePromise === promise) {
            pendingRingtonePromise = null
            true
          } else {
            false
          }
        }
        if (cleared) {
          promise.reject("RINGTONE_PICKER_FAILED", e.message, e)
        }
      }
    }
  }

  @ReactMethod
  fun getRingtoneTitle(uriString: String?, promise: Promise) {
    try {
      val cleanUri = uriString?.trim()?.takeIf { it.isNotEmpty() }
      if (cleanUri == null) {
        val defTitle = TaskAlarmStorage.resolveRingtoneTitle(
          reactContext,
          TaskAlarmStorage.defaultAlarmUri(reactContext)
        )
        promise.resolve(
          Arguments.createMap().apply {
            putBoolean("valid", true)
            putString("title", defTitle)
          }
        )
        return
      }

      val parsed = Uri.parse(cleanUri)
      val readable = TaskAlarmStorage.isRingtoneUriReadable(reactContext, parsed)
      val resolvedTitle = if (readable) {
        TaskAlarmStorage.resolveRingtoneTitle(reactContext, parsed)
      } else {
        null
      }

      promise.resolve(
        Arguments.createMap().apply {
          putBoolean("valid", readable)
          if (resolvedTitle != null) putString("title", resolvedTitle) else putNull("title")
        }
      )
    } catch (_: Exception) {
      promise.resolve(
        Arguments.createMap().apply {
          putBoolean("valid", false)
          putNull("title")
        }
      )
    }
  }

  @ReactMethod
  fun getSavedAlarmRingtone(taskId: String, promise: Promise) {
    try {
      val stored = if (taskId.isNotBlank()) {
        TaskAlarmStorage.getByTaskId(reactContext, taskId)
      } else {
        null
      }
      promise.resolve(
        Arguments.createMap().apply {
          if (!stored?.ringtoneUri.isNullOrBlank()) {
            putString("uri", stored?.ringtoneUri)
          } else {
            putNull("uri")
          }
          if (!stored?.ringtoneTitle.isNullOrBlank()) {
            putString("title", stored?.ringtoneTitle)
          } else {
            putNull("title")
          }
        }
      )
    } catch (_: Exception) {
      promise.resolve(
        Arguments.createMap().apply {
          putNull("uri")
          putNull("title")
        }
      )
    }
  }

  @ReactMethod
  fun scheduleTaskAlarm(
    taskId: String,
    title: String,
    hour: Int,
    minute: Int,
    repeat: String,
    allowInexactFallback: Boolean,
    ringtoneUri: String?,
    ringtoneTitle: String?,
    promise: Promise
  ) {
    try {
      val result = TaskAlarmScheduler.schedule(
        context = reactContext,
        taskId = taskId,
        title = title,
        hour = hour,
        minute = minute,
        repeat = repeat,
        allowInexactFallback = allowInexactFallback,
        ringtoneUri = ringtoneUri,
        ringtoneTitle = ringtoneTitle,
      )

      val map = Arguments.createMap().apply {
        putBoolean("scheduled", result.scheduled)
        putBoolean("exact", result.exact)
        putDouble("nextTriggerAtMs", result.nextTriggerAtMs.toDouble())
        if (result.reason != null) {
          putString("reason", result.reason)
        } else {
          putNull("reason")
        }
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("SCHEDULE_ALARM_FAILED", e.message, e)
    }
  }

  @ReactMethod
  fun cancelTaskAlarm(taskId: String, promise: Promise) {
    try {
      TaskAlarmScheduler.cancel(reactContext, taskId)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("CANCEL_ALARM_FAILED", e.message, e)
    }
  }

  override fun invalidate() {
    val leftover = synchronized(pickerLock) {
      val current = pendingRingtonePromise
      pendingRingtonePromise = null
      current
    }
    leftover?.resolve(
      Arguments.createMap().apply {
        putBoolean("cancelled", true)
        putNull("uri")
        putNull("title")
        putBoolean("isDefault", false)
      }
    )
    try {
      reactContext.removeActivityEventListener(activityEventListener)
    } catch (_: Exception) {
    }
    super.invalidate()
  }
}
