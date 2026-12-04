/**
 * src/features/auth/hooks/useGoogleAuth.ts
 *
 * Hook for Google OAuth authentication via Supabase and Expo WebBrowser.
 */
import { useCallback, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { authService } from '../services';
import { useAuthStore, useOnboardingStore, getResumeOnboardingRoute } from '@/store';
import { useProfileIdentityStore } from '@/store/profileIdentity.store';
import { supabase } from '@/lib/supabase';

interface UseGoogleAuthReturn {
  signInWithGoogle: () => Promise<void>;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
}

export function useGoogleAuth(): UseGoogleAuthReturn {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const setIsOnboarded = useAuthStore((s) => s.setIsOnboarded);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (isLoading) return; // Prevent duplicate concurrent requests

    setError(null);
    setIsLoading(true);

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const { data, error: authError } = await authService.signInWithGoogle();

      if (authError) {
        setError(authError.message || 'Google sign-in failed. Please try again.');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }

      if (data?.session) {
        const user = data.session.user;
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
            // silent profile check error, fallback to user_metadata
          }
        }

        setIsOnboarded(onboarded);
        setSession(data.session);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        // Immediate direct navigation — avoid bouncing through onboarding or intermediate spinners
        if (onboarded) {
          router.replace('/(app)/(tabs)/');
        } else {
          const resumeRoute = getResumeOnboardingRoute(useOnboardingStore.getState());
          router.replace(resumeRoute);
        }
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Unexpected error during Google sign-in';
      setError(message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, setSession, setIsOnboarded, router]);

  return {
    signInWithGoogle,
    isLoading,
    error,
    clearError,
  };
}
