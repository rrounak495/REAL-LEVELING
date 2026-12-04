import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import {
  evaluatePlayUpdateDecision,
  PLAY_INSTALL_STATUS,
  type EvaluatedUpdateAction,
  type PlayUpdateNativeInfo,
  type RemoteReleaseMetadata,
  type UpdateSessionState,
} from './inAppUpdateLogic';

interface PlayInAppUpdatesNativeModule {
  checkForUpdate(): Promise<PlayUpdateNativeInfo>;
  startUpdate(mode: 'flexible' | 'immediate'): Promise<{
    status: 'accepted' | 'canceled' | 'failed' | 'unavailable' | 'in_progress';
    resultCode?: number;
    reason?: string;
  }>;
  completeFlexibleUpdate(): Promise<boolean>;
}

export interface InAppUpdateUIState {
  visible: boolean;
  mode: 'flexible' | 'immediate' | 'immediate_resume' | 'ready_to_install' | 'none';
  currentVersionLabel: string;
  newVersionLabel: string;
  releaseNotes: string | null;
  allowLater: boolean;
  isDownloading: boolean;
  downloadProgress: number | null; // 0..1
  errorMessage: string | null;
}

const INITIAL_UI_STATE: InAppUpdateUIState = {
  visible: false,
  mode: 'none',
  currentVersionLabel: '',
  newVersionLabel: '',
  releaseNotes: null,
  allowLater: true,
  isDownloading: false,
  downloadProgress: null,
  errorMessage: null,
};

type StateListener = (state: InAppUpdateUIState) => void;

class InAppUpdateService {
  private state: InAppUpdateUIState = { ...INITIAL_UI_STATE };
  private sessionState: UpdateSessionState = {
    promptedVersionCode: null,
    dismissedVersionCode: null,
  };
  private lastAvailableVersionCode: number | null = null;
  private listeners = new Set<StateListener>();
  private nativeEventSub: { remove: () => void } | null = null;
  private checkInFlight: Promise<EvaluatedUpdateAction | null> | null = null;

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setState(partial: Partial<InAppUpdateUIState>): void {
    this.state = { ...this.state, ...partial };
    for (const listener of this.listeners) {
      try {
        listener(this.state);
      } catch {
        // Ignore UI subscriber callback errors
      }
    }
  }

  private getNativeModule(): PlayInAppUpdatesNativeModule | null {
    if (Platform.OS !== 'android') return null;
    return (NativeModules.PlayInAppUpdates as PlayInAppUpdatesNativeModule | undefined) ?? null;
  }

  private ensureInstallListener(): void {
    if (this.nativeEventSub || Platform.OS !== 'android') return;
    const mod = NativeModules.PlayInAppUpdates;
    if (!mod) return;
    const emitter = new NativeEventEmitter(mod);
    this.nativeEventSub = emitter.addListener(
      'onPlayUpdateStateChanged',
      (event: {
        installStatus: number;
        bytesDownloaded?: number;
        totalBytesToDownload?: number;
      }) => {
        if (event.installStatus === PLAY_INSTALL_STATUS.DOWNLOADING) {
          const total = event.totalBytesToDownload ?? 0;
          const downloaded = event.bytesDownloaded ?? 0;
          const progress = total > 0 ? Math.min(1, Math.max(0, downloaded / total)) : null;
          this.setState({
            visible: true,
            isDownloading: true,
            downloadProgress: progress,
            errorMessage: null,
          });
        } else if (event.installStatus === PLAY_INSTALL_STATUS.DOWNLOADED) {
          this.setState({
            visible: true,
            mode: 'ready_to_install',
            isDownloading: false,
            downloadProgress: 1,
            allowLater: false,
            errorMessage: null,
          });
        } else if (event.installStatus === PLAY_INSTALL_STATUS.FAILED) {
          this.setState({
            isDownloading: false,
            downloadProgress: null,
            errorMessage: 'Update download failed. You can retry whenever you are ready.',
          });
        } else if (event.installStatus === PLAY_INSTALL_STATUS.CANCELED) {
          this.setState({
            isDownloading: false,
            downloadProgress: null,
            visible: false,
          });
        }
      },
    );
  }

  private readRemoteReleaseMetadata(): RemoteReleaseMetadata {
    const releaseNotes = process.env.EXPO_PUBLIC_PLAY_RELEASE_NOTES;
    const latestVersionName = process.env.EXPO_PUBLIC_PLAY_LATEST_VERSION_NAME;
    const criticalRaw = process.env.EXPO_PUBLIC_PLAY_UPDATE_CRITICAL;
    const minSupportedRaw = process.env.EXPO_PUBLIC_CRITICAL_MIN_VERSION_CODE;
    const parsedMinCode = minSupportedRaw ? Number.parseInt(minSupportedRaw, 10) : undefined;

    return {
      latestVersionName: latestVersionName || undefined,
      releaseNotes: releaseNotes || undefined,
      isCritical: criticalRaw === 'true' || criticalRaw === '1',
      minSupportedVersionCode:
        parsedMinCode !== undefined && Number.isFinite(parsedMinCode) ? parsedMinCode : undefined,
    };
  }

  async checkForUpdate(): Promise<EvaluatedUpdateAction | null> {
    const nativeMod = this.getNativeModule();
    if (!nativeMod) return null;

    if (this.checkInFlight) {
      return this.checkInFlight;
    }

    this.ensureInstallListener();

    this.checkInFlight = (async () => {
      try {
        const info = await nativeMod.checkForUpdate();
        const remoteMeta = this.readRemoteReleaseMetadata();
        const decision = evaluatePlayUpdateDecision(info, remoteMeta, this.sessionState);

        if (!decision.shouldPrompt) {
          return decision;
        }

        this.lastAvailableVersionCode = info.availableVersionCode;
        this.sessionState.promptedVersionCode = info.availableVersionCode;

        if (decision.mode === 'immediate_resume') {
          // Play requires resuming interrupted immediate update flow
          this.setState({
            visible: true,
            mode: 'immediate_resume',
            currentVersionLabel: decision.currentVersionLabel,
            newVersionLabel: decision.newVersionLabel,
            releaseNotes: decision.releaseNotes,
            allowLater: false,
            errorMessage: null,
          });
          await this.startUpdateFlow();
          return decision;
        }

        this.setState({
          visible: true,
          mode: decision.mode,
          currentVersionLabel: decision.currentVersionLabel,
          newVersionLabel: decision.newVersionLabel,
          releaseNotes: decision.releaseNotes,
          allowLater: decision.allowLater,
          isDownloading: false,
          downloadProgress: decision.mode === 'ready_to_install' ? 1 : null,
          errorMessage: null,
        });

        return decision;
      } catch {
        // Never block startup or usage if Play Core check fails
        return null;
      } finally {
        this.checkInFlight = null;
      }
    })();

    return this.checkInFlight;
  }

  async startUpdateFlow(): Promise<void> {
    const nativeMod = this.getNativeModule();
    if (!nativeMod) {
      this.dismissForSession();
      return;
    }

    try {
      if (this.state.mode === 'ready_to_install') {
        await nativeMod.completeFlexibleUpdate();
        return;
      }

      const flowMode =
        this.state.mode === 'immediate' || this.state.mode === 'immediate_resume'
          ? 'immediate'
          : 'flexible';

      this.setState({ errorMessage: null });
      const result = await nativeMod.startUpdate(flowMode);

      if (result.status === 'accepted') {
        if (flowMode === 'flexible') {
          this.setState({ isDownloading: true, errorMessage: null });
        } else {
          this.setState({ visible: false });
        }
        return;
      }

      if (result.status === 'canceled') {
        if (flowMode === 'flexible') {
          this.dismissForSession();
        } else {
          this.setState({
            errorMessage: 'This critical update must be installed to continue.',
          });
        }
        return;
      }

      // Failed or unavailable: never trap the user for non-critical flows
      if (flowMode === 'flexible') {
        this.setState({
          isDownloading: false,
          errorMessage:
            result.reason || 'Could not start Google Play update. Please try again later.',
        });
      } else {
        this.setState({
          errorMessage:
            result.reason ||
            'Unable to reach Google Play right now. Please check your connection and retry.',
        });
      }
    } catch {
      this.setState({
        isDownloading: false,
        errorMessage: 'Update could not be started right now. Please try again later.',
      });
    }
  }

  dismissForSession(): void {
    if (this.lastAvailableVersionCode != null) {
      this.sessionState.dismissedVersionCode = this.lastAvailableVersionCode;
    }
    this.setState({
      visible: false,
      isDownloading: false,
      errorMessage: null,
    });
  }

  destroy(): void {
    if (this.nativeEventSub) {
      this.nativeEventSub.remove();
      this.nativeEventSub = null;
    }
  }
}

export const inAppUpdateService = new InAppUpdateService();
