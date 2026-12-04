import { Platform } from 'react-native';
import mobileAds, {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  AdsConsentStatus,
  MaxAdContentRating,
} from 'react-native-google-mobile-ads';

export interface AdConsentState {
  checked: boolean;
  sdkInitialized: boolean;
  canRequestAds: boolean;
  requestNonPersonalizedAdsOnly: boolean;
  consentStatus: AdsConsentStatus;
  privacyOptionsRequired: boolean;
  lastError: string | null;
}

const INITIAL_CONSENT_STATE: AdConsentState = {
  checked: false,
  sdkInitialized: false,
  canRequestAds: false,
  requestNonPersonalizedAdsOnly: true,
  consentStatus: AdsConsentStatus.UNKNOWN,
  privacyOptionsRequired: false,
  lastError: null,
};

type Listener = (state: AdConsentState) => void;

const CONSENT_TIMEOUT_MS = 6000;

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

class AdConsentService {
  private state: AdConsentState = { ...INITIAL_CONSENT_STATE };
  private listeners = new Set<Listener>();
  private initInFlight: Promise<AdConsentState> | null = null;

  getState(): AdConsentState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setState(partial: Partial<AdConsentState>): AdConsentState {
    this.state = { ...this.state, ...partial };
    for (const listener of this.listeners) {
      try {
        listener(this.state);
      } catch {
        // Ignore subscriber callback errors
      }
    }
    return this.state;
  }

  /**
   * Gathers UMP consent before initializing MobileAds SDK.
   * Never blocks app launch or crashes when offline or when UMP fails.
   */
  async initializeAndGatherConsent(): Promise<AdConsentState> {
    if (Platform.OS === 'web') {
      return this.setState({ checked: true, canRequestAds: false });
    }

    if (this.state.sdkInitialized && this.state.canRequestAds) {
      return this.state;
    }

    if (this.initInFlight) {
      return this.initInFlight;
    }

    this.initInFlight = this.runInitializationFlow().finally(() => {
      this.initInFlight = null;
    });

    return this.initInFlight;
  }

  private async resolveNonPersonalizedFlag(): Promise<boolean> {
    try {
      const choices = await AdsConsent.getUserChoices();
      // Request personalized ads only when user consented to core ads/storage purposes
      // or UMP did not require GDPR consent in this region.
      const gdprApplies = await AdsConsent.getGdprApplies().catch(() => false);
      if (!gdprApplies) {
        return false;
      }
      const hasPersonalizedConsent =
        choices.selectPersonalisedAds &&
        choices.createAPersonalisedAdsProfile &&
        choices.storeAndAccessInformationOnDevice;
      return !hasPersonalizedConsent;
    } catch {
      return true;
    }
  }

  private async ensureMobileAdsInitialized(): Promise<void> {
    if (this.state.sdkInitialized) return;
    try {
      await mobileAds().setRequestConfiguration({
        maxAdContentRating: MaxAdContentRating.T,
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
      });
      await withTimeout(mobileAds().initialize(), CONSENT_TIMEOUT_MS, 'MobileAds initialize');
      this.setState({ sdkInitialized: true, lastError: null });
    } catch (err) {
      this.setState({
        sdkInitialized: false,
        lastError: err instanceof Error ? err.message : 'MobileAds init failed',
      });
    }
  }

  private async runInitializationFlow(): Promise<AdConsentState> {
    let canRequestAds = false;
    let consentStatus = AdsConsentStatus.UNKNOWN;
    let privacyOptionsRequired = false;
    let requestNonPersonalizedAdsOnly = true;
    let lastError: string | null = null;

    try {
      const consentInfo = await withTimeout(
        AdsConsent.gatherConsent({ tagForUnderAgeOfConsent: false }),
        CONSENT_TIMEOUT_MS,
        'UMP gatherConsent',
      );
      canRequestAds = Boolean(consentInfo.canRequestAds);
      consentStatus = consentInfo.status;
      privacyOptionsRequired =
        consentInfo.privacyOptionsRequirementStatus ===
        AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;

      if (canRequestAds) {
        requestNonPersonalizedAdsOnly = await this.resolveNonPersonalizedFlag();
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Consent check failed';
      try {
        const cachedInfo = await AdsConsent.getConsentInfo();
        canRequestAds = Boolean(cachedInfo.canRequestAds);
        consentStatus = cachedInfo.status;
        privacyOptionsRequired =
          cachedInfo.privacyOptionsRequirementStatus ===
          AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
      } catch {
        canRequestAds = false;
      }
    }

    this.setState({
      checked: true,
      canRequestAds,
      consentStatus,
      privacyOptionsRequired,
      requestNonPersonalizedAdsOnly,
      lastError,
    });

    if (!canRequestAds) {
      return this.state;
    }

    await this.ensureMobileAdsInitialized();
    return this.state;
  }

  async showPrivacyOptionsForm(): Promise<boolean> {
    try {
      const updated = await AdsConsent.showPrivacyOptionsForm();
      const canRequestAds = Boolean(updated.canRequestAds);
      const requestNonPersonalizedAdsOnly = canRequestAds
        ? await this.resolveNonPersonalizedFlag()
        : true;
      this.setState({
        checked: true,
        canRequestAds,
        consentStatus: updated.status,
        privacyOptionsRequired:
          updated.privacyOptionsRequirementStatus ===
          AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
        requestNonPersonalizedAdsOnly,
      });
      if (canRequestAds) {
        await this.ensureMobileAdsInitialized();
      }
      return true;
    } catch {
      return false;
    }
  }
}

export const adConsentService = new AdConsentService();
