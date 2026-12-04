import { Platform } from 'react-native';
import { resolveAdRuntimeConfig, type ResolvedAdConfig } from './adConfigLogic';

export * from './adConfigLogic';

export function getAdConfig(): ResolvedAdConfig {
  const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : true;
  return resolveAdRuntimeConfig(isDev, Platform.OS, {
    coachBannerId: process.env.EXPO_PUBLIC_ADMOB_COACH_BANNER_ID,
    rankInterstitialId: process.env.EXPO_PUBLIC_ADMOB_RANK_INTERSTITIAL_ID,
  });
}
