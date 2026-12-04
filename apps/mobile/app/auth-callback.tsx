/**
 * app/auth-callback.tsx — Deep-Link OAuth Callback Route
 *
 * Handles deep-link redirects for OAuth (e.g., Google Sign-In) arriving
 * at `realleveling://auth-callback` from external browsers or Android Intent filters.
 *
 * Safely exchanges authorization codes or sets session from fragment tokens,
 * prevents duplicate exchanges or redirect loops, and navigates to the app root.
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import { supabase } from '@lib/supabase';
import { useAuthStore, useOnboardingStore, getResumeOnboardingRoute } from '@store';
import { useProfileIdentityStore } from '@/store/profileIdentity.store';
import type { Session } from '@supabase/supabase-js';
import { colors, fontFamily } from '@/theme';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    code?: string;
    error?: string;
    error_description?: string;
  }>();

  const [statusText, setStatusText] = useState('Authenticating Leveler...');
  const [hasError, setHasError] = useState(false);
  const isHandled = useRef(false);

  useEffect(() => {
    let isMounted = true;

    async function handleSessionSuccess(session: Session) {
      const user = session.user;
      let onboarded = user?.user_metadata?.['onboarding_completed'] === true;

      if (
        user?.id &&
        (!onboarded || !useProfileIdentityStore.getState().getIdentityForUser(user.id))
      ) {
        try {
          const { data: profile } = await supabase
            .from('profiles')
            .select('onboarding_status, username, display_name, bio, avatar_url')
            .eq('id', user.id)
            .maybeSingle();

          if (profile) {
            useProfileIdentityStore.getState().syncFromRemoteProfile(user.id, profile);
          }
          if (!onboarded && profile?.onboarding_status === 'COMPLETED') {
            onboarded = true;
            supabase.auth.updateUser({ data: { onboarding_completed: true } }).catch(() => {});
          }
        } catch {
          // fallback
        }
      }

      useAuthStore.getState().setIsOnboarded(onboarded);
      useAuthStore.getState().setSession(session);

      if (isMounted) {
        if (onboarded) {
          router.replace('/(app)/(tabs)/');
        } else {
          const resumeRoute = getResumeOnboardingRoute(useOnboardingStore.getState());
          router.replace(resumeRoute);
        }
      }
    }

    async function processOAuthCallback() {
      if (isHandled.current) return;
      isHandled.current = true;

      try {
        // 1. If session is already active in store, immediately navigate to destination
        const activeSession = useAuthStore.getState().session;
        if (activeSession) {
          await handleSessionSuccess(activeSession);
          return;
        }

        // 2. Check for OAuth error returned in query params
        const authError = params.error_description || params.error;
        if (authError) {
          if (isMounted) {
            setHasError(true);
            setStatusText(String(authError));
            setTimeout(() => {
              if (isMounted) router.replace('/(auth)/login');
            }, 2500);
          }
          return;
        }

        // 3. Check for PKCE authorization code in query params
        const code = params.code;
        if (typeof code === 'string' && code.length > 0) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            if (isMounted) {
              setHasError(true);
              setStatusText(error.message || 'Authorization code exchange failed.');
              setTimeout(() => {
                if (isMounted) router.replace('/(auth)/login');
              }, 2500);
            }
            return;
          }

          if (data?.session) {
            await handleSessionSuccess(data.session);
            return;
          }
        }

        // 4. Check for implicit token in fragment / hash (e.g., #access_token=...&refresh_token=...)
        const initialUrl = await Linking.getInitialURL();
        if (initialUrl && initialUrl.includes('#')) {
          const hashIndex = initialUrl.indexOf('#');
          const hashParams = new URLSearchParams(initialUrl.substring(hashIndex + 1));
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');

          if (accessToken && refreshToken) {
            const { data, error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });

            if (error) {
              if (isMounted) {
                setHasError(true);
                setStatusText(error.message || 'Failed to initialize session.');
                setTimeout(() => {
                  if (isMounted) router.replace('/(auth)/login');
                }, 2500);
              }
              return;
            }

            if (data?.session) {
              await handleSessionSuccess(data.session);
              return;
            }
          }
        }

        // 5. Fallback: check if Supabase client already holds a valid session
        const { data: currentSessionData } = await supabase.auth.getSession();
        if (currentSessionData?.session) {
          await handleSessionSuccess(currentSessionData.session);
          return;
        }

        // 6. No credentials found in callback URL: redirect safely to welcome screen
        if (isMounted) {
          router.replace('/(auth)/welcome');
        }
      } catch (err: unknown) {
        if (isMounted) {
          setHasError(true);
          const message =
            err instanceof Error ? err.message : 'Authentication could not be completed.';
          setStatusText(message);
          setTimeout(() => {
            if (isMounted) router.replace('/(auth)/login');
          }, 2500);
        }
      }
    }

    processOAuthCallback();

    return () => {
      isMounted = false;
    };
  }, [params.code, params.error, params.error_description, router]);

  return (
    <View style={styles.container}>
      {!hasError ? (
        <ActivityIndicator color={colors.purple.neon} size="large" />
      ) : (
        <Text style={styles.errorIcon}>⚠️</Text>
      )}
      <Text style={[styles.text, hasError && styles.errorText]}>{statusText}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#03030A',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  text: {
    marginTop: 20,
    color: '#E0E7FF',
    fontFamily: fontFamily.exo2.regular,
    fontSize: 16,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  errorText: {
    color: '#F87171',
    fontFamily: fontFamily.exo2.semiBold,
  },
  errorIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
});
