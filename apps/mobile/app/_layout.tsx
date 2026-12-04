/**
 * app/_layout.tsx — Root Application Layout
 *
 * WHY THIS IS THE MOST IMPORTANT FILE:
 * This is the single entry point for the entire app. Every provider,
 * every global initialization, every singleton setup lives here.
 * Order matters — providers wrap their dependents.
 *
 * INITIALIZATION ORDER:
 * 1. Sentry initialization — Early crash observability
 * 2. validateEnv()     — Fail fast if env vars are missing
 * 3. Fonts loaded      — Before any UI renders (prevents font flash)
 * 4. GestureHandler    — Must wrap the entire app for gestures to work
 * 5. QueryClient       — Provides React Query context to all screens
 * 6. ThemeProvider     — Distributes centralized Dark / Light / System theme
 * 7. Stack navigator   — Expo Router navigation shell (ALWAYS mounted unconditionally)
 * 8. Supabase auth     — Initialize session, listen for auth changes
 * 9. SplashScreen      — Hidden after fonts + init complete
 */
import { useEffect, useState, useCallback, useRef } from 'react';
import { Stack, router } from 'expo-router';
import { View, Text, Pressable, StyleSheet, AppState } from 'react-native';
import * as Linking from 'expo-linking';
import { QueryClientProvider, focusManager } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { GlobalPopupQueue } from '@/components/ui/GlobalPopupQueue';
import { RewardOverlay } from '@/components/system/RewardOverlay';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Rajdhani_600SemiBold } from '@expo-google-fonts/rajdhani/600SemiBold';
import { Rajdhani_700Bold } from '@expo-google-fonts/rajdhani/700Bold';
import { Exo2_400Regular } from '@expo-google-fonts/exo-2/400Regular';
import { Exo2_600SemiBold } from '@expo-google-fonts/exo-2/600SemiBold';
import { Exo2_700Bold } from '@expo-google-fonts/exo-2/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_600SemiBold } from '@expo-google-fonts/jetbrains-mono/600SemiBold';
import * as Sentry from '@sentry/react-native';

import '../global.css';
import '@/lib/i18n';
import { queryClient } from '@lib/query-client';
import { validateEnv } from '@lib/env';
import { useAuthStore } from '@store';
import { useProfileIdentityStore } from '@/store/profileIdentity.store';
import { ThemeProvider } from '@/theme';
import { authService } from '@/features/auth/services';
import { parseRecoveryUrl } from '@/features/auth/utils/parseRecoveryUrl';
import { supabase } from '@lib/supabase';
import { performSignOutCleanup } from '@lib/auth-cleanup';
import { SplashSequence } from '@/components/splash';
import { configureNotificationHandler } from '@/services/notificationConfig';
import { adConsentService } from '@/services/ads/adConsentService';
import { interstitialAdManager } from '@/services/ads/InterstitialAdManager';

// ── Initialize Sentry Crash Reporting ─────────────────────────────────────
const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
if (sentryDsn && !sentryDsn.includes('dummy') && !sentryDsn.includes('@o0.ingest.sentry.io/0')) {
  Sentry.init({
    dsn: sentryDsn,
    debug: false,
    tracesSampleRate: 0.2,
    enableNativeCrashHandling: true,
  });
}

// ── Initialize global notification handling ──────────────────────────────
try {
  configureNotificationHandler();
} catch (e) {
  console.warn('[Notification Handler Init Warning]', e);
}

// ── Step 1: Validate environment on module load ───────────────────────────
try {
  validateEnv();
} catch (e) {
  console.error('[FATAL ENV ERROR]', e);
}

// ── Step 2: Prevent splash screen from auto-hiding ───────────────────────
SplashScreen.preventAutoHideAsync().catch(() => {});

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <View style={errorStyles.container}>
      <Text style={errorStyles.title}>Something went wrong</Text>
      <Text style={errorStyles.message}>{error?.message || 'An unexpected error occurred.'}</Text>
      <Pressable style={errorStyles.button} onPress={retry}>
        <Text style={errorStyles.buttonText}>Reload App</Text>
      </Pressable>
    </View>
  );
}

const errorStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05051A',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  message: {
    color: '#8A8AB0',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  button: {
    backgroundColor: '#8B3CF7',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
});

function RootLayout() {
  const setSession = useAuthStore((s) => s.setSession);
  const setInitialized = useAuthStore((s) => s.setInitialized);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const [splashFinished, setSplashFinished] = useState(false);

  const pendingNavigationRef = useRef<{ pathname: string; params?: Record<string, string> } | null>(
    null,
  );

  const handleSplashFinished = useCallback(() => {
    setSplashFinished(true);
  }, []);

  // ── Step 3: Load all design system fonts with safety timeout ────────────
  const [fontsLoaded, fontError] = useFonts({
    Rajdhani_600SemiBold,
    Rajdhani_700Bold,
    Exo2_400Regular,
    Exo2_600SemiBold,
    Exo2_700Bold,
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_600SemiBold,
    // Cross-platform font name aliases for legacy components
    'Inter-Regular': Inter_400Regular,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
  });

  const [fontTimeoutFired, setFontTimeoutFired] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setFontTimeoutFired(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (fontError) {
      console.error('[Font Loading Error]', fontError);
    }
  }, [fontError]);

  const fontsReady = fontsLoaded || fontError != null || fontTimeoutFired;
  const isAppReady = fontsReady && isInitialized;
  const isAppReadyRef = useRef(isAppReady);

  useEffect(() => {
    isAppReadyRef.current = isAppReady;
  }, [isAppReady]);

  // Safe navigation helper: buffers target route if navigation tree isn't ready
  const navigateSafely = useCallback(
    (target: { pathname: string; params?: Record<string, string> }) => {
      if (isAppReadyRef.current) {
        router.push(target as any);
      } else {
        pendingNavigationRef.current = target;
      }
    },
    [],
  );

  // Flush any pending navigation once app is ready
  useEffect(() => {
    if (isAppReady && pendingNavigationRef.current) {
      const target = pendingNavigationRef.current;
      pendingNavigationRef.current = null;
      router.push(target as any);
    }
  }, [isAppReady]);

  // ── Step 4: Initialize Supabase auth with safety race & timeout ─────────
  useEffect(() => {
    let isMounted = true;
    let authTimeout: ReturnType<typeof setTimeout>;
    const inFlightOnboardingSyncs = new Map<string, Promise<void>>();
    const syncedOnboardingUsers = new Set<string>();

    const syncOnboardingStatus = async (
      user: { id: string; user_metadata?: Record<string, unknown> } | null | undefined,
    ) => {
      if (!user) return;
      if (
        user.user_metadata?.['onboarding_completed'] === true ||
        useAuthStore.getState().isOnboarded
      ) {
        useAuthStore.getState().setIsOnboarded(true);
        syncedOnboardingUsers.add(user.id);
        return;
      }
      if (syncedOnboardingUsers.has(user.id)) return;
      const existing = inFlightOnboardingSyncs.get(user.id);
      if (existing) return existing;

      const promise = (async () => {
        try {
          const { data } = await supabase
            .from('profiles')
            .select('onboarding_status, username, display_name, bio, avatar_url')
            .eq('id', user.id)
            .maybeSingle();
          if (!isMounted || useAuthStore.getState().user?.id !== user.id) {
            return;
          }
          if (data) {
            useProfileIdentityStore.getState().syncFromRemoteProfile(user.id, data);
          }
          syncedOnboardingUsers.add(user.id);
          if (data?.onboarding_status === 'COMPLETED') {
            useAuthStore.getState().setIsOnboarded(true);
            supabase.auth.updateUser({ data: { onboarding_completed: true } }).catch(() => {});
          }
        } catch (e) {
          console.warn('[Profile Onboarding Check Error]', e);
        } finally {
          inFlightOnboardingSyncs.delete(user.id);
        }
      })();

      inFlightOnboardingSyncs.set(user.id, promise);
      return promise;
    };

    const initAuth = async () => {
      let raceTimer: ReturnType<typeof setTimeout> | undefined;
      try {
        const result = await Promise.race([
          authService.getSession(),
          new Promise<{ data: { session: null }; error: null }>((resolve) => {
            raceTimer = setTimeout(() => resolve({ data: { session: null }, error: null }), 1500);
          }),
        ]);
        if (isMounted && result?.data?.session) {
          setSession(result.data.session);
          if (useAuthStore.getState().isOnboarded) {
            void syncOnboardingStatus(result.data.session.user);
          } else {
            await syncOnboardingStatus(result.data.session.user);
          }
        }
      } catch (error) {
        console.warn('[Auth Init Error]', error);
      } finally {
        if (raceTimer) clearTimeout(raceTimer);
        if (isMounted) {
          setInitialized(true);
          clearTimeout(authTimeout);
        }
      }
    };

    authTimeout = setTimeout(() => {
      if (isMounted) {
        setInitialized(true);
      }
    }, 1500);

    initAuth();

    const {
      data: { subscription },
    } = authService.onAuthStateChange(async (event, session) => {
      setSession(session);
      if (event === 'SIGNED_OUT') {
        syncedOnboardingUsers.clear();
        inFlightOnboardingSyncs.clear();
        useAuthStore.getState().setIsOnboarded(false);
        useAuthStore.getState().setIsPasswordRecovery(false);
        useAuthStore.getState().setRecoveryUrl(null);
        await performSignOutCleanup();
      } else if (event === 'PASSWORD_RECOVERY') {
        useAuthStore.getState().setIsPasswordRecovery(true);
        navigateSafely({ pathname: '/reset-password' });
      } else if (session?.user) {
        await syncOnboardingStatus(session.user);
      }
    });

    // Check cold-start deep-link URL on launch
    Linking.getInitialURL()
      .then((initialUrl) => {
        if (initialUrl && initialUrl.includes('reset-password')) {
          useAuthStore.getState().setIsPasswordRecovery(true);
          useAuthStore.getState().setRecoveryUrl(initialUrl);
          const parsed = parseRecoveryUrl(initialUrl);
          const params: Record<string, string> = {};
          if (parsed.code) params.code = parsed.code;
          if (parsed.tokenHash) params.token_hash = parsed.tokenHash;
          if (parsed.token) params.token = parsed.token;
          if (parsed.accessToken) params.access_token = parsed.accessToken;
          if (parsed.refreshToken) params.refresh_token = parsed.refreshToken;
          if (parsed.type) params.type = parsed.type;
          if (parsed.error) params.error = parsed.error;
          if (parsed.errorDescription) params.error_description = parsed.errorDescription;

          navigateSafely({
            pathname: '/reset-password',
            params,
          });
        }
      })
      .catch((err) => {
        console.warn('[RootLayout] Error reading initial URL:', err);
      });

    // Deep-link listener for incoming recovery / auth URLs while app is running
    const handleDeepLink = (event: { url: string }) => {
      const url = event.url;
      if (url && url.includes('reset-password')) {
        useAuthStore.getState().setIsPasswordRecovery(true);
        useAuthStore.getState().setRecoveryUrl(url);

        // Forward parsed parameters to /reset-password route
        const parsed = parseRecoveryUrl(url);
        const params: Record<string, string> = {};
        if (parsed.code) params.code = parsed.code;
        if (parsed.tokenHash) params.token_hash = parsed.tokenHash;
        if (parsed.token) params.token = parsed.token;
        if (parsed.accessToken) params.access_token = parsed.accessToken;
        if (parsed.refreshToken) params.refresh_token = parsed.refreshToken;
        if (parsed.type) params.type = parsed.type;
        if (parsed.error) params.error = parsed.error;
        if (parsed.errorDescription) params.error_description = parsed.errorDescription;

        navigateSafely({
          pathname: '/reset-password',
          params,
        });
      }
    };

    const linkSubscription = Linking.addEventListener('url', handleDeepLink);

    return () => {
      isMounted = false;
      clearTimeout(authTimeout);
      subscription.unsubscribe();
      linkSubscription.remove();
    };
  }, [setSession, setInitialized, navigateSafely]);

  // ── Step 5: Initialize UMP Consent, AdMob SDK & React Query AppState focus ─
  useEffect(() => {
    if (!isAppReady || !splashFinished) return;

    focusManager.setFocused(AppState.currentState === 'active');
    interstitialAdManager.start();
    void adConsentService.initializeAndGatherConsent();

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      focusManager.setFocused(nextState === 'active');
      if (nextState === 'active') {
        const current = adConsentService.getState();
        if (!current.checked || (current.canRequestAds && !current.sdkInitialized)) {
          void adConsentService.initializeAndGatherConsent();
        }
      }
    });

    return () => {
      appStateSub.remove();
      interstitialAdManager.destroy();
    };
  }, [isAppReady, splashFinished]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#05051A' }}>
      <SafeAreaProvider style={{ flex: 1, backgroundColor: '#05051A' }}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            {/* Always mount Stack unconditionally to prevent early navigation crashes */}
            <Stack
              screenOptions={{
                headerShown: false,
                animation: 'slide_from_right',
                contentStyle: { backgroundColor: '#03030A' },
              }}
            />
            {isAppReady && (
              <>
                <GlobalPopupQueue />
                <RewardOverlay />
              </>
            )}
            {/* Animated splash rendered as an absolute overlay until initialization finishes */}
            {!splashFinished && (
              <View
                pointerEvents={splashFinished ? 'none' : 'auto'}
                style={[StyleSheet.absoluteFill, { zIndex: 9999 }]}
              >
                <SplashSequence
                  fontsReady={fontsReady}
                  isInitialized={isInitialized}
                  onFinish={handleSplashFinished}
                />
              </View>
            )}
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default Sentry.wrap(RootLayout);
