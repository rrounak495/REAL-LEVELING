import { AppState, type AppStateStatus } from 'react-native';
import { AdEventType, InterstitialAd } from 'react-native-google-mobile-ads';
import { getAdConfig, INTERSTITIAL_MAX_IMPRESSIONS_PER_SESSION } from './adConfig';
import { adConsentService } from './adConsentService';
import {
  InterstitialFrequencyController,
  type RankInterstitialPlacement,
} from './interstitialFrequencyController';

export {
  InterstitialFrequencyController,
  type InterstitialBlockReason,
  type InterstitialFrequencyConfig,
  type RankInterstitialPlacement,
} from './interstitialFrequencyController';

class SharedInterstitialAdManager {
  private frequencyController = new InterstitialFrequencyController();
  private currentAd: InterstitialAd | null = null;
  private unsubscribers: (() => void)[] = [];
  private isLoading = false;
  private isLoaded = false;
  private isShowing = false;
  private activeBattleLocks = 0;
  private appState: AppStateStatus = AppState.currentState || 'active';
  private pendingContinue: (() => void) | null = null;
  private showSafetyTimer: ReturnType<typeof setTimeout> | null = null;
  private consentUnsubscribe: (() => void) | null = null;
  private appStateSubscription: { remove: () => void } | null = null;
  private isStarted = false;

  start(): void {
    if (this.isStarted) return;
    this.isStarted = true;
    this.appState = AppState.currentState || 'active';

    this.consentUnsubscribe = adConsentService.subscribe((consent) => {
      if (consent.canRequestAds && consent.sdkInitialized && !this.isLoaded && !this.isLoading) {
        this.preload();
      }
    });

    this.appStateSubscription = AppState.addEventListener('change', (nextState) => {
      this.appState = nextState;
      if (nextState === 'active') {
        const consent = adConsentService.getState();
        if (consent.canRequestAds && consent.sdkInitialized && !this.isLoaded && !this.isLoading) {
          this.preload();
        }
      }
    });
  }

  setBattleActive(active: boolean): void {
    if (active) {
      this.activeBattleLocks += 1;
    } else {
      this.activeBattleLocks = Math.max(0, this.activeBattleLocks - 1);
    }
  }

  private clearCurrentAd(): void {
    for (const unsub of this.unsubscribers) {
      try {
        unsub();
      } catch {
        // Ignore cleanup errors
      }
    }
    this.unsubscribers = [];
    this.currentAd = null;
    this.isLoading = false;
    this.isLoaded = false;
  }

  private clearSafetyTimer(): void {
    if (this.showSafetyTimer) {
      clearTimeout(this.showSafetyTimer);
      this.showSafetyTimer = null;
    }
  }

  private flushPendingContinue(): void {
    this.clearSafetyTimer();
    const fn = this.pendingContinue;
    this.pendingContinue = null;
    if (fn) {
      try {
        fn();
      } catch {
        // Never allow navigation callback errors to crash ad cleanup
      }
    }
  }

  preload(): void {
    if (!this.isStarted) {
      this.start();
    }

    if (this.isLoading || this.isLoaded || this.isShowing) {
      return;
    }

    if (
      this.frequencyController.getImpressionsCount() >= INTERSTITIAL_MAX_IMPRESSIONS_PER_SESSION
    ) {
      return;
    }

    const consent = adConsentService.getState();
    if (!consent.canRequestAds || !consent.sdkInitialized) {
      return;
    }

    if ((AppState.currentState || this.appState) !== 'active') {
      return;
    }

    const { rankInterstitialAdUnitId } = getAdConfig();
    this.clearCurrentAd();
    this.isLoading = true;

    try {
      const interstitial = InterstitialAd.createForAdRequest(rankInterstitialAdUnitId, {
        requestNonPersonalizedAdsOnly: consent.requestNonPersonalizedAdsOnly,
      });

      const unsubLoaded = interstitial.addAdEventListener(AdEventType.LOADED, () => {
        this.isLoading = false;
        this.isLoaded = true;
      });

      const unsubOpened = interstitial.addAdEventListener(AdEventType.OPENED, () => {
        this.clearSafetyTimer();
        this.isShowing = true;
        this.frequencyController.recordImpression(Date.now());
      });

      const unsubClosed = interstitial.addAdEventListener(AdEventType.CLOSED, () => {
        this.isShowing = false;
        this.isLoaded = false;
        this.clearCurrentAd();
        this.flushPendingContinue();
        // Preload next interstitial only after dismissal and within session cap
        this.preload();
      });

      const unsubError = interstitial.addAdEventListener(AdEventType.ERROR, () => {
        const wasShowing = this.isShowing;
        this.isLoading = false;
        this.isLoaded = false;
        this.isShowing = false;
        this.clearCurrentAd();
        if (wasShowing) {
          this.flushPendingContinue();
        }
      });

      this.unsubscribers = [unsubLoaded, unsubOpened, unsubClosed, unsubError];
      this.currentAd = interstitial;
      interstitial.load();
    } catch {
      this.clearCurrentAd();
    }
  }

  /**
   * Shows a preloaded interstitial at a natural Rank transition if eligible.
   * Always invokes `onContinue` immediately if capped, offline, unconsented, or unavailable.
   */
  maybeShowAndContinue(_placement: RankInterstitialPlacement, onContinue: () => void): void {
    let continued = false;
    const safeContinue = () => {
      if (continued) return;
      continued = true;
      onContinue();
    };

    const consent = adConsentService.getState();
    const gate = this.frequencyController.canShow(Date.now(), {
      isShowing: this.isShowing,
      isBattleActive: this.activeBattleLocks > 0,
      isAppActive: (AppState.currentState || this.appState) === 'active',
      isConsentReady: consent.canRequestAds && consent.sdkInitialized,
      isAdLoaded: this.isLoaded && Boolean(this.currentAd),
    });

    if (!gate.allowed || !this.currentAd) {
      if (consent.canRequestAds && consent.sdkInitialized && !this.isLoaded && !this.isLoading) {
        this.preload();
      }
      safeContinue();
      return;
    }

    this.pendingContinue = safeContinue;
    this.isShowing = true;
    this.clearSafetyTimer();
    // Safety net: never leave callers deadlocked if AdMob fails to emit CLOSED/ERROR
    this.showSafetyTimer = setTimeout(() => {
      this.isShowing = false;
      this.isLoaded = false;
      this.clearCurrentAd();
      this.flushPendingContinue();
    }, 15_000);

    try {
      this.currentAd.show().catch(() => {
        this.isShowing = false;
        this.isLoaded = false;
        this.clearCurrentAd();
        this.flushPendingContinue();
      });
    } catch {
      this.isShowing = false;
      this.isLoaded = false;
      this.clearCurrentAd();
      this.flushPendingContinue();
    }
  }

  destroy(): void {
    this.isShowing = false;
    this.clearCurrentAd();
    this.flushPendingContinue();
    if (this.consentUnsubscribe) {
      this.consentUnsubscribe();
      this.consentUnsubscribe = null;
    }
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }
    this.isStarted = false;
  }
}

export const interstitialAdManager = new SharedInterstitialAdManager();
