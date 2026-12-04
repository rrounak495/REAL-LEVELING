export const VERIFIED_ADMOB_APP_ID = 'ca-app-pub-4629729099182915~6705838019';
export const VERIFIED_COACH_BANNER_AD_UNIT_ID = 'ca-app-pub-4629729099182915/5231928065';
export const VERIFIED_RANK_INTERSTITIAL_AD_UNIT_ID = 'ca-app-pub-4629729099182915/6545009739';

export const GOOGLE_TEST_ANDROID_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
export const GOOGLE_TEST_IOS_APP_ID = 'ca-app-pub-3940256099942544~1458002511';

export const GOOGLE_TEST_ANDROID_ADAPTIVE_BANNER_ID = 'ca-app-pub-3940256099942544/9214589741';
export const GOOGLE_TEST_ANDROID_INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';
export const GOOGLE_TEST_IOS_ADAPTIVE_BANNER_ID = 'ca-app-pub-3940256099942544/2435281174';
export const GOOGLE_TEST_IOS_INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/4411468910';

export const INTERSTITIAL_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes
export const INTERSTITIAL_MAX_IMPRESSIONS_PER_SESSION = 2;

const ADMOB_UNIT_ID_PATTERN = /^ca-app-pub-\d{16}\/\d{10}$/;

export interface ResolvedAdConfig {
  environment: 'debug' | 'release';
  isTestAds: boolean;
  appId: string;
  coachBannerAdUnitId: string;
  rankInterstitialAdUnitId: string;
}

function selectValidReleaseUnitId(candidate: string | undefined, fallback: string): string {
  if (candidate && ADMOB_UNIT_ID_PATTERN.test(candidate.trim())) {
    return candidate.trim();
  }
  return fallback;
}

/**
 * Resolves runtime AdMob IDs strictly separating debug test IDs from release production IDs.
 * Debug builds NEVER fall back to production Ad Unit IDs.
 */
export function resolveAdRuntimeConfig(
  isDev: boolean,
  platformOs = 'android',
  envOverrides?: {
    coachBannerId?: string | undefined;
    rankInterstitialId?: string | undefined;
  },
): ResolvedAdConfig {
  if (isDev) {
    const isIos = platformOs === 'ios';
    return {
      environment: 'debug',
      isTestAds: true,
      appId: isIos ? GOOGLE_TEST_IOS_APP_ID : GOOGLE_TEST_ANDROID_APP_ID,
      coachBannerAdUnitId: isIos
        ? GOOGLE_TEST_IOS_ADAPTIVE_BANNER_ID
        : GOOGLE_TEST_ANDROID_ADAPTIVE_BANNER_ID,
      rankInterstitialAdUnitId: isIos
        ? GOOGLE_TEST_IOS_INTERSTITIAL_ID
        : GOOGLE_TEST_ANDROID_INTERSTITIAL_ID,
    };
  }

  return {
    environment: 'release',
    isTestAds: false,
    appId: VERIFIED_ADMOB_APP_ID,
    coachBannerAdUnitId: selectValidReleaseUnitId(
      envOverrides?.coachBannerId,
      VERIFIED_COACH_BANNER_AD_UNIT_ID,
    ),
    rankInterstitialAdUnitId: selectValidReleaseUnitId(
      envOverrides?.rankInterstitialId,
      VERIFIED_RANK_INTERSTITIAL_AD_UNIT_ID,
    ),
  };
}
