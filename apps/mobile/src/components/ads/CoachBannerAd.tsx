import React, { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { getAdConfig } from '@/services/ads/adConfig';
import { adConsentService, type AdConsentState } from '@/services/ads/adConsentService';
import { useTheme } from '@/theme';

export const RESERVED_BANNER_HEIGHT = 60;

export interface CoachBannerAdProps {
  /**
   * Hides and unmounts the active banner slot while the soft keyboard is open
   * so the keyboard never overlaps the banner or obstructs the input capsule.
   */
  isKeyboardVisible?: boolean;
}

export const CoachBannerAd = React.memo(function CoachBannerAd({
  isKeyboardVisible = false,
}: CoachBannerAdProps) {
  const [isFocused, setIsFocused] = useState(true);
  const { isLight } = useTheme();
  const [consent, setConsent] = useState<AdConsentState>(() => adConsentService.getState());
  const [isAppActive, setIsAppActive] = useState(
    () => (AppState.currentState || 'active') === 'active',
  );
  const [bannerHeight, setBannerHeight] = useState<number>(RESERVED_BANNER_HEIGHT);
  const [adState, setAdState] = useState<'loading' | 'loaded' | 'no-fill'>('loading');

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

  useEffect(() => {
    const unsubConsent = adConsentService.subscribe(setConsent);
    if (!adConsentService.getState().checked) {
      void adConsentService.initializeAndGatherConsent();
    }
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      setIsAppActive(nextState === 'active');
    });
    return () => {
      unsubConsent();
      appStateSub.remove();
    };
  }, []);

  const shouldRenderBanner =
    !isKeyboardVisible &&
    isFocused &&
    isAppActive &&
    consent.canRequestAds &&
    consent.sdkInitialized;

  useEffect(() => {
    if (shouldRenderBanner) {
      setAdState('loading');
    }
  }, [shouldRenderBanner]);

  // Collapse banner cleanly while soft keyboard is open, when consent denies ads, or on no-fill
  if (isKeyboardVisible || (consent.checked && !consent.canRequestAds) || adState === 'no-fill') {
    return null;
  }

  const { coachBannerAdUnitId } = getAdConfig();

  return (
    <View
      accessibilityLabel="Sponsored banner space"
      style={[
        styles.container,
        {
          minHeight: bannerHeight,
          backgroundColor: isLight ? '#EEF1F8' : '#0A0D1B',
          borderColor: isLight ? 'rgba(113, 56, 212, 0.12)' : 'rgba(139, 92, 246, 0.14)',
        },
      ]}
    >
      {shouldRenderBanner ? (
        <BannerAd
          requestOptions={{
            requestNonPersonalizedAdsOnly: consent.requestNonPersonalizedAdsOnly,
          }}
          size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
          unitId={coachBannerAdUnitId}
          onAdFailedToLoad={() => {
            setAdState('no-fill');
          }}
          onAdLoaded={() => {
            setAdState('loaded');
          }}
          onSizeChange={(dimensions) => {
            if (dimensions?.height && dimensions.height >= 48) {
              setBannerHeight(dimensions.height);
            }
          }}
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    minHeight: RESERVED_BANNER_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1,
    overflow: 'hidden',
  },
});
