export const PLAY_UPDATE_AVAILABILITY = {
  UNKNOWN: 0,
  UPDATE_NOT_AVAILABLE: 1,
  UPDATE_AVAILABLE: 2,
  DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS: 3,
} as const;

export const PLAY_INSTALL_STATUS = {
  UNKNOWN: 0,
  PENDING: 1,
  DOWNLOADING: 2,
  INSTALLING: 3,
  INSTALLED: 4,
  FAILED: 5,
  CANCELED: 6,
  DOWNLOADED: 11,
} as const;

export interface PlayUpdateNativeInfo {
  updateAvailable: boolean;
  updateInProgress?: boolean;
  updateAvailability: number;
  availableVersionCode: number;
  installedVersionCode: number;
  installedVersionName: string;
  updatePriority: number;
  clientVersionStalenessDays: number | null;
  flexibleAllowed: boolean;
  immediateAllowed: boolean;
  installStatus: number;
  apiUnavailable: boolean;
  reason?: string | undefined;
}

export interface RemoteReleaseMetadata {
  latestVersionName?: string | undefined;
  releaseNotes?: string | undefined;
  isCritical?: boolean | undefined;
  minSupportedVersionCode?: number | undefined;
}

export interface UpdateSessionState {
  promptedVersionCode: number | null;
  dismissedVersionCode: number | null;
}

export type EvaluatedUpdateAction =
  | {
      shouldPrompt: false;
      mode: 'none';
      reason:
        | 'api_unavailable'
        | 'no_update_available'
        | 'version_not_newer'
        | 'not_allowed'
        | 'already_prompted_this_session';
    }
  | {
      shouldPrompt: true;
      mode: 'flexible' | 'immediate' | 'immediate_resume' | 'ready_to_install';
      currentVersionLabel: string;
      newVersionLabel: string;
      releaseNotes: string | null;
      allowLater: boolean;
    };

export function evaluatePlayUpdateDecision(
  info: PlayUpdateNativeInfo,
  remoteMeta?: RemoteReleaseMetadata,
  sessionState?: UpdateSessionState,
): EvaluatedUpdateAction {
  if (info.apiUnavailable) {
    return { shouldPrompt: false, mode: 'none', reason: 'api_unavailable' };
  }

  const currentVersionLabel = `${info.installedVersionName || '1.0.0'} (Build ${info.installedVersionCode})`;
  const newVersionLabel = remoteMeta?.latestVersionName
    ? `${remoteMeta.latestVersionName} (Build ${info.availableVersionCode})`
    : `Build ${info.availableVersionCode}`;
  const releaseNotes =
    remoteMeta?.releaseNotes && remoteMeta.releaseNotes.trim().length > 0
      ? remoteMeta.releaseNotes.trim()
      : null;

  // Case 1: Flexible update finished downloading — offer immediate restart/install
  if (info.installStatus === PLAY_INSTALL_STATUS.DOWNLOADED) {
    return {
      shouldPrompt: true,
      mode: 'ready_to_install',
      currentVersionLabel,
      newVersionLabel,
      releaseNotes,
      allowLater: false,
    };
  }

  // Case 2: Interrupted Google Play Immediate update must resume immediately
  if (
    info.updateInProgress ||
    info.updateAvailability === PLAY_UPDATE_AVAILABILITY.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS
  ) {
    return {
      shouldPrompt: true,
      mode: 'immediate_resume',
      currentVersionLabel,
      newVersionLabel,
      releaseNotes,
      allowLater: false,
    };
  }

  if (!info.updateAvailable) {
    return { shouldPrompt: false, mode: 'none', reason: 'no_update_available' };
  }

  if (info.availableVersionCode <= info.installedVersionCode) {
    return { shouldPrompt: false, mode: 'none', reason: 'version_not_newer' };
  }

  const criticalByMinVersion =
    typeof remoteMeta?.minSupportedVersionCode === 'number' &&
    remoteMeta.minSupportedVersionCode > 0 &&
    info.installedVersionCode < remoteMeta.minSupportedVersionCode;

  const isCriticalRelease =
    Boolean(remoteMeta?.isCritical) || criticalByMinVersion || info.updatePriority >= 4;

  if (isCriticalRelease && info.immediateAllowed) {
    return {
      shouldPrompt: true,
      mode: 'immediate',
      currentVersionLabel,
      newVersionLabel,
      releaseNotes,
      allowLater: false,
    };
  }

  const chosenMode: 'flexible' | 'immediate' | null = info.flexibleAllowed
    ? 'flexible'
    : info.immediateAllowed
      ? 'immediate'
      : null;

  if (!chosenMode) {
    return { shouldPrompt: false, mode: 'none', reason: 'not_allowed' };
  }

  // Never repeatedly prompt the same flexible update during the same session
  if (
    chosenMode === 'flexible' &&
    (sessionState?.dismissedVersionCode === info.availableVersionCode ||
      sessionState?.promptedVersionCode === info.availableVersionCode)
  ) {
    return { shouldPrompt: false, mode: 'none', reason: 'already_prompted_this_session' };
  }

  return {
    shouldPrompt: true,
    mode: chosenMode,
    currentVersionLabel,
    newVersionLabel,
    releaseNotes,
    allowLater: chosenMode === 'flexible',
  };
}
