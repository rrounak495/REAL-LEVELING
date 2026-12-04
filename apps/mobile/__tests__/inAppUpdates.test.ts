import {
  evaluatePlayUpdateDecision,
  PLAY_INSTALL_STATUS,
  PLAY_UPDATE_AVAILABILITY,
  type PlayUpdateNativeInfo,
} from '../src/services/updates/inAppUpdateLogic';

export {};

function assertEqual<T>(actual: T, expected: T, message?: string): void {
  if (actual !== expected) {
    throw new Error(
      message ?? `Assertion failed: expected ${String(expected)}, got ${String(actual)}`,
    );
  }
}

function makeBaseInfo(overrides?: Partial<PlayUpdateNativeInfo>): PlayUpdateNativeInfo {
  return {
    updateAvailable: true,
    updateInProgress: false,
    updateAvailability: PLAY_UPDATE_AVAILABILITY.UPDATE_AVAILABLE,
    availableVersionCode: 18,
    installedVersionCode: 17,
    installedVersionName: '1.0.16',
    updatePriority: 2,
    clientVersionStalenessDays: 1,
    flexibleAllowed: true,
    immediateAllowed: true,
    installStatus: PLAY_INSTALL_STATUS.UNKNOWN,
    apiUnavailable: false,
    ...overrides,
  };
}

function runInAppUpdateTests(): void {
  // 1. Genuine update available triggers Flexible prompt with version & release notes
  {
    const res = evaluatePlayUpdateDecision(
      makeBaseInfo(),
      {
        latestVersionName: '1.0.17',
        releaseNotes: '• Improved Phone Alarms\n• Performance fixes',
      },
      { promptedVersionCode: null, dismissedVersionCode: null },
    );
    assertEqual(res.shouldPrompt, true);
    if (res.shouldPrompt) {
      assertEqual(res.mode, 'flexible');
      assertEqual(res.allowLater, true);
      assertEqual(res.currentVersionLabel, '1.0.16 (Build 17)');
      assertEqual(res.newVersionLabel, '1.0.17 (Build 18)');
      assertEqual(res.releaseNotes, '• Improved Phone Alarms\n• Performance fixes');
    }
  }

  // 2. No update available -> never prompt
  {
    const res = evaluatePlayUpdateDecision(
      makeBaseInfo({
        updateAvailable: false,
        updateAvailability: PLAY_UPDATE_AVAILABILITY.UPDATE_NOT_AVAILABLE,
      }),
    );
    assertEqual(res.shouldPrompt, false);
    if (!res.shouldPrompt) {
      assertEqual(res.reason, 'no_update_available');
    }
  }

  // 3. Installed version already matches or exceeds Play version -> never prompt
  {
    const res = evaluatePlayUpdateDecision(
      makeBaseInfo({
        availableVersionCode: 17,
        installedVersionCode: 17,
      }),
    );
    assertEqual(res.shouldPrompt, false);
    if (!res.shouldPrompt) {
      assertEqual(res.reason, 'version_not_newer');
    }
  }

  // 4. Play Store API unavailable (sideloaded APK / offline) -> fail open cleanly
  {
    const res = evaluatePlayUpdateDecision(
      makeBaseInfo({
        updateAvailable: false,
        apiUnavailable: true,
        reason: 'ERROR_APP_NOT_OWNED',
      }),
    );
    assertEqual(res.shouldPrompt, false);
    if (!res.shouldPrompt) {
      assertEqual(res.reason, 'api_unavailable');
    }
  }

  // 5. Update cancellation / "Later" in session prevents repeated prompts for same version
  {
    const res = evaluatePlayUpdateDecision(
      makeBaseInfo(),
      {},
      { promptedVersionCode: 18, dismissedVersionCode: 18 },
    );
    assertEqual(res.shouldPrompt, false);
    if (!res.shouldPrompt) {
      assertEqual(res.reason, 'already_prompted_this_session');
    }
  }

  // 6. Flexible update download completed -> prompt Restart & Install cleanly
  {
    const res = evaluatePlayUpdateDecision(
      makeBaseInfo({
        installStatus: PLAY_INSTALL_STATUS.DOWNLOADED,
      }),
      { latestVersionName: '1.0.17' },
      { promptedVersionCode: 18, dismissedVersionCode: 18 },
    );
    assertEqual(res.shouldPrompt, true);
    if (res.shouldPrompt) {
      assertEqual(res.mode, 'ready_to_install');
      assertEqual(res.allowLater, false);
    }
  }

  // 7. Critical update (by flag, min version, or priority >= 4) selects Immediate with no Later
  {
    const byPriority = evaluatePlayUpdateDecision(makeBaseInfo({ updatePriority: 5 }));
    assertEqual(byPriority.shouldPrompt, true);
    if (byPriority.shouldPrompt) {
      assertEqual(byPriority.mode, 'immediate');
      assertEqual(byPriority.allowLater, false);
    }

    const byMinVersion = evaluatePlayUpdateDecision(makeBaseInfo(), {
      minSupportedVersionCode: 18,
    });
    assertEqual(byMinVersion.shouldPrompt, true);
    if (byMinVersion.shouldPrompt) {
      assertEqual(byMinVersion.mode, 'immediate');
      assertEqual(byMinVersion.allowLater, false);
    }
  }

  // 8. Immediate update interrupted mid-flow resumes automatically
  {
    const resumed = evaluatePlayUpdateDecision(
      makeBaseInfo({
        updateInProgress: true,
        updateAvailability: PLAY_UPDATE_AVAILABILITY.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS,
      }),
    );
    assertEqual(resumed.shouldPrompt, true);
    if (resumed.shouldPrompt) {
      assertEqual(resumed.mode, 'immediate_resume');
      assertEqual(resumed.allowLater, false);
    }
  }

  // 9. Immediate failure fallback: if immediate is disallowed and flexible allowed, degrades safely
  {
    const degraded = evaluatePlayUpdateDecision(
      makeBaseInfo({
        updatePriority: 5,
        immediateAllowed: false,
        flexibleAllowed: true,
      }),
    );
    assertEqual(degraded.shouldPrompt, true);
    if (degraded.shouldPrompt) {
      assertEqual(degraded.mode, 'flexible');
    }
  }

  console.warn('✅ All 9 Google Play In-App Update logic test suites passed.');
}

runInAppUpdateTests();
