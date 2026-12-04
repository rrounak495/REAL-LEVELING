package com.realleveling.app

import android.app.Activity
import android.content.Intent
import android.content.IntentSender
import android.os.Build
import androidx.core.content.pm.PackageInfoCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallState
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.ActivityResult
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability

class PlayInAppUpdatesModule(
  private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

  companion object {
    const val NAME = "PlayInAppUpdates"
    private const val REQUEST_CODE_APP_UPDATE = 49201
    private const val EVENT_UPDATE_STATE = "onPlayUpdateStateChanged"
  }

  private val appUpdateManager: AppUpdateManager by lazy {
    AppUpdateManagerFactory.create(reactContext)
  }

  private val promiseLock = Any()
  @Volatile private var pendingUpdatePromise: Promise? = null
  private var listenerRegistered = false
  private var activeListenerCount = 0

  private val installStateListener = InstallStateUpdatedListener { state: InstallState ->
    val params = Arguments.createMap().apply {
      putInt("installStatus", state.installStatus())
      putDouble("bytesDownloaded", state.bytesDownloaded().toDouble())
      putDouble("totalBytesToDownload", state.totalBytesToDownload().toDouble())
      putInt("installErrorCode", state.installErrorCode())
    }
    emitEvent(EVENT_UPDATE_STATE, params)
    if (state.installStatus() == InstallStatus.INSTALLED ||
      state.installStatus() == InstallStatus.FAILED ||
      state.installStatus() == InstallStatus.CANCELED
    ) {
      unregisterInstallListener()
    }
  }

  private val activityEventListener = object : BaseActivityEventListener() {
    override fun onActivityResult(
      activity: Activity,
      requestCode: Int,
      resultCode: Int,
      data: Intent?
    ) {
      if (requestCode != REQUEST_CODE_APP_UPDATE) return
      val promise = synchronized(promiseLock) {
        val p = pendingUpdatePromise
        pendingUpdatePromise = null
        p
      } ?: return

      val map = Arguments.createMap()
      when (resultCode) {
        Activity.RESULT_OK -> {
          map.putString("status", "accepted")
          map.putInt("resultCode", resultCode)
        }
        Activity.RESULT_CANCELED -> {
          unregisterInstallListener()
          map.putString("status", "canceled")
          map.putInt("resultCode", resultCode)
        }
        ActivityResult.RESULT_IN_APP_UPDATE_FAILED -> {
          unregisterInstallListener()
          map.putString("status", "failed")
          map.putInt("resultCode", resultCode)
        }
        else -> {
          unregisterInstallListener()
          map.putString("status", "failed")
          map.putInt("resultCode", resultCode)
        }
      }
      promise.resolve(map)
    }
  }

  init {
    reactContext.addActivityEventListener(activityEventListener)
  }

  override fun getName(): String = NAME

  @ReactMethod
  fun addListener(eventName: String) {
    activeListenerCount += 1
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    activeListenerCount = maxOf(0, activeListenerCount - count)
  }

  private fun emitEvent(eventName: String, params: WritableMap) {
    if (!reactContext.hasActiveReactInstance()) return
    try {
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(eventName, params)
    } catch (_: Exception) {
      // Ignore if JS catalyst is tearing down
    }
  }

  private fun registerInstallListener() {
    if (!listenerRegistered) {
      try {
        appUpdateManager.registerListener(installStateListener)
        listenerRegistered = true
      } catch (_: Exception) {
      }
    }
  }

  private fun unregisterInstallListener() {
    if (listenerRegistered) {
      try {
        appUpdateManager.unregisterListener(installStateListener)
      } catch (_: Exception) {
      }
      listenerRegistered = false
    }
  }

  private fun getInstalledVersionInfo(): Pair<Long, String> {
    return try {
      val pm = reactContext.packageManager
      val pkgInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.getPackageInfo(
          reactContext.packageName,
          android.content.pm.PackageManager.PackageInfoFlags.of(0)
        )
      } else {
        @Suppress("DEPRECATION")
        pm.getPackageInfo(reactContext.packageName, 0)
      }
      val versionCode = PackageInfoCompat.getLongVersionCode(pkgInfo)
      val versionName = pkgInfo.versionName ?: "1.0.0"
      Pair(versionCode, versionName)
    } catch (_: Exception) {
      Pair(BuildConfig.VERSION_CODE.toLong(), BuildConfig.VERSION_NAME)
    }
  }

  private fun buildInfoMap(info: AppUpdateInfo): WritableMap {
    val (installedVersionCode, installedVersionName) = getInstalledVersionInfo()
    val availability = info.updateAvailability()
    val isAvailable = availability == UpdateAvailability.UPDATE_AVAILABLE ||
      availability == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS
    val inProgress = availability == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS

    return Arguments.createMap().apply {
      putBoolean("updateAvailable", isAvailable)
      putBoolean("updateInProgress", inProgress)
      putInt("updateAvailability", availability)
      putInt("availableVersionCode", info.availableVersionCode())
      putDouble("installedVersionCode", installedVersionCode.toDouble())
      putString("installedVersionName", installedVersionName)
      putInt("updatePriority", info.updatePriority())
      val staleness = info.clientVersionStalenessDays()
      if (staleness != null) {
        putInt("clientVersionStalenessDays", staleness)
      } else {
        putNull("clientVersionStalenessDays")
      }
      putBoolean("flexibleAllowed", info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE))
      putBoolean("immediateAllowed", info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE))
      putInt("installStatus", info.installStatus())
      putBoolean("apiUnavailable", false)
    }
  }

  @ReactMethod
  fun checkForUpdate(promise: Promise) {
    try {
      appUpdateManager.appUpdateInfo
        .addOnSuccessListener { info ->
          promise.resolve(buildInfoMap(info))
        }
        .addOnFailureListener { error ->
          val (installedVersionCode, installedVersionName) = getInstalledVersionInfo()
          val map = Arguments.createMap().apply {
            putBoolean("updateAvailable", false)
            putBoolean("updateInProgress", false)
            putInt("updateAvailability", UpdateAvailability.UNKNOWN)
            putInt("availableVersionCode", 0)
            putDouble("installedVersionCode", installedVersionCode.toDouble())
            putString("installedVersionName", installedVersionName)
            putInt("updatePriority", 0)
            putNull("clientVersionStalenessDays")
            putBoolean("flexibleAllowed", false)
            putBoolean("immediateAllowed", false)
            putInt("installStatus", InstallStatus.UNKNOWN)
            putBoolean("apiUnavailable", true)
            putString("reason", error.message ?: "Play In-App Updates unavailable")
          }
          promise.resolve(map)
        }
    } catch (e: Exception) {
      val (installedVersionCode, installedVersionName) = getInstalledVersionInfo()
      val map = Arguments.createMap().apply {
        putBoolean("updateAvailable", false)
        putBoolean("apiUnavailable", true)
        putDouble("installedVersionCode", installedVersionCode.toDouble())
        putString("installedVersionName", installedVersionName)
        putString("reason", e.message ?: "Play In-App Updates check failed")
      }
      promise.resolve(map)
    }
  }

  @ReactMethod
  fun startUpdate(mode: String, promise: Promise) {
    val initialActivity = reactContext.currentActivity
    if (initialActivity == null || initialActivity.isFinishing || initialActivity.isDestroyed) {
      promise.resolve(Arguments.createMap().apply {
        putString("status", "failed")
        putString("reason", "No active foreground Activity")
      })
      return
    }

    synchronized(promiseLock) {
      if (pendingUpdatePromise != null) {
        promise.resolve(Arguments.createMap().apply {
          putString("status", "in_progress")
          putString("reason", "An update prompt is already in progress")
        })
        return
      }
      pendingUpdatePromise = promise
    }

    val updateType = if (mode == "immediate") AppUpdateType.IMMEDIATE else AppUpdateType.FLEXIBLE

    try {
      appUpdateManager.appUpdateInfo
        .addOnSuccessListener { info ->
          val isReadyToStart = info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE ||
            info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS
          if (!isReadyToStart || !info.isUpdateTypeAllowed(updateType)) {
            synchronized(promiseLock) {
              pendingUpdatePromise = null
            }
            promise.resolve(Arguments.createMap().apply {
              putString("status", "unavailable")
              putString("reason", "Requested Google Play update flow is not allowed right now")
            })
            return@addOnSuccessListener
          }

          if (updateType == AppUpdateType.FLEXIBLE) {
            registerInstallListener()
          }

          UiThreadUtil.runOnUiThread {
            val currentActivity = reactContext.currentActivity ?: initialActivity
            if (currentActivity.isFinishing || currentActivity.isDestroyed) {
              synchronized(promiseLock) {
                pendingUpdatePromise = null
              }
              unregisterInstallListener()
              promise.resolve(Arguments.createMap().apply {
                putString("status", "failed")
                putString("reason", "Activity is no longer active")
              })
              return@runOnUiThread
            }
            try {
              val started = appUpdateManager.startUpdateFlowForResult(
                info,
                currentActivity,
                AppUpdateOptions.newBuilder(updateType).build(),
                REQUEST_CODE_APP_UPDATE
              )
              if (!started) {
                synchronized(promiseLock) {
                  pendingUpdatePromise = null
                }
                unregisterInstallListener()
                promise.resolve(Arguments.createMap().apply {
                  putString("status", "failed")
                  putString("reason", "Play Store declined to launch the update UI")
                })
              }
            } catch (e: IntentSender.SendIntentException) {
              synchronized(promiseLock) {
                pendingUpdatePromise = null
              }
              unregisterInstallListener()
              promise.resolve(Arguments.createMap().apply {
                putString("status", "failed")
                putString("reason", e.message ?: "SendIntentException while starting Play update")
              })
            } catch (e: Exception) {
              synchronized(promiseLock) {
                pendingUpdatePromise = null
              }
              unregisterInstallListener()
              promise.resolve(Arguments.createMap().apply {
                putString("status", "failed")
                putString("reason", e.message ?: "Unexpected error starting Play update")
              })
            }
          }
        }
        .addOnFailureListener { error ->
          synchronized(promiseLock) {
            pendingUpdatePromise = null
          }
          promise.resolve(Arguments.createMap().apply {
            putString("status", "failed")
            putString("reason", error.message ?: "Could not query Play Store update info")
          })
        }
    } catch (e: Exception) {
      synchronized(promiseLock) {
        pendingUpdatePromise = null
      }
      unregisterInstallListener()
      promise.resolve(Arguments.createMap().apply {
        putString("status", "failed")
        putString("reason", e.message ?: "Play In-App Updates unavailable")
      })
    }
  }

  @ReactMethod
  fun completeFlexibleUpdate(promise: Promise) {
    try {
      appUpdateManager.completeUpdate()
        .addOnSuccessListener {
          unregisterInstallListener()
          promise.resolve(true)
        }
        .addOnFailureListener { error ->
          promise.reject("COMPLETE_UPDATE_FAILED", error.message, error)
        }
    } catch (e: Exception) {
      promise.reject("COMPLETE_UPDATE_FAILED", e.message, e)
    }
  }

  override fun invalidate() {
    unregisterInstallListener()
    synchronized(promiseLock) {
      pendingUpdatePromise = null
    }
    try {
      reactContext.removeActivityEventListener(activityEventListener)
    } catch (_: Exception) {
    }
    super.invalidate()
  }
}
