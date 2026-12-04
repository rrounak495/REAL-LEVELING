package com.realleveling.app.update

import android.app.Activity
import android.content.Context
import android.util.Log
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.IntentSenderRequest
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallException
import com.google.android.play.core.install.model.ActivityResult
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.UpdateAvailability
import com.realleveling.app.BuildConfig

private const val TAG = "ForceUpdate"

internal enum class ForceUpdateAction {
    NONE,
    START_IMMEDIATE,
    RESUME_IMMEDIATE
}

internal object ForceUpdateEvaluator {
    /**
     * Evaluates whether an immediate update flow should start or resume.
     * Does NOT gate on updatePriority or staleness days.
     */
    fun evaluate(
        updateAvailability: Int,
        isImmediateAllowed: Boolean,
        fromOnResume: Boolean
    ): ForceUpdateAction {
        if (updateAvailability == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) {
            return ForceUpdateAction.RESUME_IMMEDIATE
        }

        if (!fromOnResume &&
            updateAvailability == UpdateAvailability.UPDATE_AVAILABLE &&
            isImmediateAllowed
        ) {
            return ForceUpdateAction.START_IMMEDIATE
        }

        return ForceUpdateAction.NONE
    }
}

/**
 * Manages Google Play Immediate In-App Updates.
 *
 * - Checks AppUpdateInfo on every app launch.
 * - Starts AppUpdateType.IMMEDIATE whenever UPDATE_AVAILABLE & immediate allowed (no priority/staleness gate).
 * - In onResume, resumes DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS.
 * - If the user cancels Play's IMMEDIATE flow, re-prompts Play's IMMEDIATE flow (no custom fake dialog).
 * - If Play Store is unavailable, offline, or returns an error, logs and lets the app continue.
 */
class ForceUpdateManager(
    context: Context,
    customManager: AppUpdateManager? = null
) {
    private val appContext = context.applicationContext
    private val appUpdateManager: AppUpdateManager =
        customManager ?: AppUpdateManagerFactory.create(appContext)

    private var isChecking = false
    private var isFlowInFlight = false
    private var shouldRePromptOnResume = false

    fun checkForUpdate(
        launcher: ActivityResultLauncher<IntentSenderRequest>,
        fromOnResume: Boolean
    ) {
        if (isChecking || isFlowInFlight) return
        isChecking = true

        val shouldTreatResumeAsPrompt = fromOnResume && shouldRePromptOnResume
        val effectiveFromOnResume = fromOnResume && !shouldTreatResumeAsPrompt

        try {
            appUpdateManager.appUpdateInfo
                .addOnSuccessListener { info ->
                    isChecking = false
                    if (shouldTreatResumeAsPrompt) {
                        shouldRePromptOnResume = false
                    }
                    handleAppUpdateInfo(info, launcher, fromOnResume = effectiveFromOnResume)
                }
                .addOnFailureListener { e ->
                    isChecking = false
                    val errorCode = (e as? InstallException)?.errorCode
                    Log.w(
                        TAG,
                        "Play Store unavailable or appUpdateInfo failed: errorCode=$errorCode, msg=${e.message}",
                        e
                    )
                }
        } catch (e: Exception) {
            isChecking = false
            val errorCode = (e as? InstallException)?.errorCode
            Log.w(TAG, "Exception requesting appUpdateInfo: errorCode=$errorCode, msg=${e.message}", e)
        }
    }

    private fun handleAppUpdateInfo(
        info: AppUpdateInfo,
        launcher: ActivityResultLauncher<IntentSenderRequest>,
        fromOnResume: Boolean
    ) {
        val availability = info.updateAvailability()
        val availableVersionCode = info.availableVersionCode()
        val installedVersionCode = BuildConfig.VERSION_CODE
        val immediateAllowed = info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)

        Log.i(
            TAG,
            "appUpdateInfo: installedVersionCode=$installedVersionCode, " +
                "availableVersionCode=$availableVersionCode, updateAvailability=$availability, " +
                "immediateAllowed=$immediateAllowed, fromOnResume=$fromOnResume"
        )

        val action = ForceUpdateEvaluator.evaluate(
            updateAvailability = availability,
            isImmediateAllowed = immediateAllowed,
            fromOnResume = fromOnResume
        )

        when (action) {
            ForceUpdateAction.START_IMMEDIATE,
            ForceUpdateAction.RESUME_IMMEDIATE -> {
                startImmediateFlow(info, launcher)
            }
            ForceUpdateAction.NONE -> Unit
        }
    }

    private fun startImmediateFlow(
        info: AppUpdateInfo,
        launcher: ActivityResultLauncher<IntentSenderRequest>
    ) {
        try {
            isFlowInFlight = true
            val options = AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build()
            val started = appUpdateManager.startUpdateFlowForResult(info, launcher, options)
            if (!started) {
                isFlowInFlight = false
                Log.w(TAG, "startUpdateFlowForResult(IMMEDIATE) returned false")
            }
        } catch (e: Exception) {
            isFlowInFlight = false
            val errorCode = (e as? InstallException)?.errorCode
            Log.w(TAG, "startUpdateFlowForResult(IMMEDIATE) failed: errorCode=$errorCode, msg=${e.message}", e)
        }
    }

    fun onUpdateFlowResult(resultCode: Int) {
        isFlowInFlight = false
        when (resultCode) {
            Activity.RESULT_OK -> {
                shouldRePromptOnResume = false
                Log.i(TAG, "Immediate update flow completed (RESULT_OK)")
            }
            Activity.RESULT_CANCELED -> {
                shouldRePromptOnResume = true
                Log.w(TAG, "Immediate update flow canceled by user (resultCode=$resultCode); will re-prompt")
            }
            ActivityResult.RESULT_IN_APP_UPDATE_FAILED -> {
                shouldRePromptOnResume = false
                Log.e(TAG, "Immediate update flow failed (RESULT_IN_APP_UPDATE_FAILED=$resultCode)")
            }
            else -> {
                shouldRePromptOnResume = false
                Log.w(TAG, "Immediate update flow ended with resultCode=$resultCode")
            }
        }
    }
}
