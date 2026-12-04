/**
 * app/reset-password.tsx — Dedicated Password Reset Route
 *
 * Handles deep-link redirects for Supabase password recovery arriving
 * at `realleveling://reset-password` from email reset links.
 *
 * Supports:
 * 1. Supabase OTP / Token Hash (`?token_hash=...&type=recovery`)
 * 2. PKCE Authorization Code exchange (`?code=...`)
 * 3. Implicit token hash fragments (`#access_token=...&refresh_token=...&type=recovery`)
 * 4. Error detection (`?error=...&error_description=...` / expired OTPs)
 * 5. Cold-start & background-resumed deep linking with asynchronous grace period
 *
 * Enforces strict password validation (8+ chars, uppercase, number, matching confirm).
 */
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import * as Haptics from 'expo-haptics';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Button } from '@/components/ui/Button';
import { AppTextInput } from '@/components/ui/TextInput';
import { GlassCard } from '@/components/ui/GlassCard';
import { useAuthStore } from '@store';
import { authService } from '@/features/auth/services';
import { parseRecoveryUrl, type ParsedRecoveryUrl } from '@/features/auth/utils/parseRecoveryUrl';
import { colors, fontFamily } from '@theme';

interface CandidatePayload {
  code?: string | null | undefined;
  tokenHash?: string | null | undefined;
  token?: string | null | undefined;
  tokens?: { access_token: string; refresh_token: string } | null | undefined;
  error?:
    | { error?: string | null | undefined; description?: string | null | undefined }
    | null
    | undefined;
  type?: string | null | undefined;
}

export default function ResetPasswordScreen() {
  const router = useRouter();
  const searchParams = useLocalSearchParams<{
    code?: string;
    token_hash?: string;
    token?: string;
    access_token?: string;
    refresh_token?: string;
    error?: string;
    error_description?: string;
    error_code?: string;
    type?: string;
  }>();

  // Verification & Session States
  const [isVerifying, setIsVerifying] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  // Form States
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const isSubmittingRef = useRef(false);
  const isExchangingRef = useRef(false);
  const isResolvedRef = useRef(false);
  const graceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Password Requirement Checks ──────────────────────────────────────────
  const validation = useMemo(() => {
    const hasMinLength = newPassword.length >= 8;
    const hasUppercase = /[A-Z]/.test(newPassword);
    const hasNumber = /[0-9]/.test(newPassword);
    const matchesConfirm =
      newPassword.length > 0 && confirmPassword.length > 0 && newPassword === confirmPassword;

    const isValid = hasMinLength && hasUppercase && hasNumber && matchesConfirm;

    return {
      hasMinLength,
      hasUppercase,
      hasNumber,
      matchesConfirm,
      isValid,
    };
  }, [newPassword, confirmPassword]);

  // ── Establish Recovery Session ───────────────────────────────────────────
  const processCandidate = useCallback(async (candidate: CandidatePayload): Promise<boolean> => {
    // 1. Check for incoming error indicators from Supabase
    if (candidate.error?.error || candidate.error?.description) {
      const rawErr = (
        (candidate.error.description || '') +
        ' ' +
        (candidate.error.error || '')
      ).toLowerCase();
      if (
        rawErr.includes('expired') ||
        rawErr.includes('otp_expired') ||
        rawErr.includes('access_denied')
      ) {
        setSessionError(
          'This password reset link has expired or has already been used. Please request a fresh reset link.',
        );
      } else {
        setSessionError(
          candidate.error.description ||
            candidate.error.error ||
            'Invalid password reset link. Please request a new one.',
        );
      }
      setIsVerifying(false);
      isResolvedRef.current = true;
      return true;
    }

    // Guard against concurrent/duplicate token exchanges
    if (isExchangingRef.current || isResolvedRef.current) {
      return false;
    }

    // 2. Token Hash / OTP Recovery Verification
    if (candidate.tokenHash && candidate.tokenHash.length > 0) {
      isExchangingRef.current = true;
      try {
        const { data, error } = await authService.verifyOtp({
          token_hash: candidate.tokenHash,
          type: 'recovery',
        });

        if (error) {
          console.warn('[reset-password] verifyOtp error:', error.message);
          const msg = error.message.toLowerCase();
          if (msg.includes('expired') || msg.includes('invalid') || msg.includes('used')) {
            setSessionError(
              'This recovery link has expired or has already been used. Please request a new reset link.',
            );
          } else {
            setSessionError(
              error.message ||
                'The recovery link is invalid or expired. Please request a new reset link.',
            );
          }
          setIsVerifying(false);
          isResolvedRef.current = true;
          return true;
        }

        if (data?.session) {
          useAuthStore.getState().setSession(data.session);
          useAuthStore.getState().setIsPasswordRecovery(true);
          setSessionError(null);
          setIsVerifying(false);
          isResolvedRef.current = true;
          return true;
        }
      } catch (e: any) {
        console.warn('[reset-password] verifyOtp unexpected exception:', e);
        setSessionError('Could not verify recovery link. Please request a new reset link.');
        setIsVerifying(false);
        isResolvedRef.current = true;
        return true;
      } finally {
        isExchangingRef.current = false;
      }
    }

    // 3. PKCE Authorization Code Exchange
    if (candidate.code && candidate.code.length > 0) {
      isExchangingRef.current = true;
      try {
        const { data, error } = await authService.exchangeCodeForSession(candidate.code);
        if (error) {
          console.warn('[reset-password] exchangeCodeForSession error:', error.message);
          const msg = error.message.toLowerCase();
          if (msg.includes('expired') || msg.includes('invalid') || msg.includes('used')) {
            setSessionError(
              'This recovery link has expired or has already been used. Please request a new reset link.',
            );
          } else {
            setSessionError(
              'The recovery link is invalid or has expired. Please request a new reset link.',
            );
          }
          setIsVerifying(false);
          isResolvedRef.current = true;
          return true;
        }

        if (data?.session) {
          useAuthStore.getState().setSession(data.session);
          useAuthStore.getState().setIsPasswordRecovery(true);
          setSessionError(null);
          setIsVerifying(false);
          isResolvedRef.current = true;
          return true;
        }
      } catch (e: any) {
        console.warn('[reset-password] exchangeCodeForSession unexpected exception:', e);
        setSessionError('Could not exchange authorization code. Please request a new reset link.');
        setIsVerifying(false);
        isResolvedRef.current = true;
        return true;
      } finally {
        isExchangingRef.current = false;
      }
    }

    // 4. Implicit Hash Fragment Tokens
    if (candidate.tokens?.access_token && candidate.tokens?.refresh_token) {
      isExchangingRef.current = true;
      try {
        const { data, error } = await authService.setSession({
          access_token: candidate.tokens.access_token,
          refresh_token: candidate.tokens.refresh_token,
        });

        if (error) {
          console.warn('[reset-password] setSession error:', error.message);
          setSessionError(
            'Failed to authenticate recovery session. Please request a new reset link.',
          );
          setIsVerifying(false);
          isResolvedRef.current = true;
          return true;
        }

        if (data?.session) {
          useAuthStore.getState().setSession(data.session);
          useAuthStore.getState().setIsPasswordRecovery(true);
          setSessionError(null);
          setIsVerifying(false);
          isResolvedRef.current = true;
          return true;
        }
      } catch (e: any) {
        console.warn('[reset-password] setSession unexpected exception:', e);
        setSessionError('Could not establish recovery session. Please request a new reset link.');
        setIsVerifying(false);
        isResolvedRef.current = true;
        return true;
      } finally {
        isExchangingRef.current = false;
      }
    }

    // 5. Fallback: only honor an already-active session if a password recovery flow is active
    if (useAuthStore.getState().isPasswordRecovery) {
      const { data: activeSessionData } = await authService.getSession();
      if (activeSessionData?.session) {
        setSessionError(null);
        setIsVerifying(false);
        isResolvedRef.current = true;
        return true;
      }
    }

    return false;
  }, []);

  // Helper to convert parsed recovery URL into CandidatePayload
  const toCandidateFromParsed = useCallback((parsed: ParsedRecoveryUrl): CandidatePayload => {
    return {
      code: parsed.code,
      tokenHash: parsed.tokenHash,
      token: parsed.token,
      tokens:
        parsed.accessToken && parsed.refreshToken
          ? {
              access_token: parsed.accessToken,
              refresh_token: parsed.refreshToken,
            }
          : null,
      error:
        parsed.error || parsed.errorDescription
          ? { error: parsed.error, description: parsed.errorDescription }
          : null,
      type: parsed.type,
    };
  }, []);

  // ── Recovery Lifecycle Orchestration ─────────────────────────────────────
  useEffect(() => {
    let isMounted = true;

    // Grace period timer: wait 2500ms before asserting "no active session"
    // This allows incoming deep-link events from Android's singleTask intent to be delivered
    graceTimerRef.current = setTimeout(async () => {
      if (!isMounted || isResolvedRef.current) return;

      // Final check only if recovery flow was flagged active
      if (useAuthStore.getState().isPasswordRecovery) {
        const { data } = await authService.getSession();
        if (data?.session) {
          setSessionError(null);
          setIsVerifying(false);
          isResolvedRef.current = true;
          return;
        }
      }

      setSessionError(
        'No active password recovery session found. Please open the link sent to your email or request a new reset link.',
      );
      setIsVerifying(false);
      isResolvedRef.current = true;
    }, 2500);

    const evaluateRecovery = async () => {
      // 1. Source A: Check searchParams from Expo Router
      const paramCode = searchParams.code;
      const paramTokenHash = searchParams.token_hash;
      const paramToken = searchParams.token;
      const paramAccessToken = searchParams.access_token;
      const paramRefreshToken = searchParams.refresh_token;
      const paramError = searchParams.error || searchParams.error_code;
      const paramDesc = searchParams.error_description;
      const paramType = searchParams.type;

      if (
        paramError ||
        paramCode ||
        paramTokenHash ||
        paramToken ||
        (paramAccessToken && paramRefreshToken)
      ) {
        const handled = await processCandidate({
          code: paramCode,
          tokenHash: paramTokenHash,
          token: paramToken,
          tokens:
            paramAccessToken && paramRefreshToken
              ? {
                  access_token: paramAccessToken,
                  refresh_token: paramRefreshToken,
                }
              : null,
          error: paramError || paramDesc ? { error: paramError, description: paramDesc } : null,
          type: paramType,
        });

        if (handled && graceTimerRef.current) {
          clearTimeout(graceTimerRef.current);
          return;
        }
      }

      // 2. Source B: Check cached recoveryUrl from Auth Store (stored by _layout.tsx)
      const cachedRecoveryUrl = useAuthStore.getState().recoveryUrl;
      if (cachedRecoveryUrl && cachedRecoveryUrl.includes('reset-password')) {
        const parsed = parseRecoveryUrl(cachedRecoveryUrl);
        const handled = await processCandidate(toCandidateFromParsed(parsed));
        if (handled && graceTimerRef.current) {
          clearTimeout(graceTimerRef.current);
          return;
        }
      }

      // 3. Source C: Check cold-start Linking.getInitialURL()
      try {
        const initialUrl = await Linking.getInitialURL();
        if (initialUrl && initialUrl.includes('reset-password')) {
          const parsed = parseRecoveryUrl(initialUrl);
          const handled = await processCandidate(toCandidateFromParsed(parsed));
          if (handled && graceTimerRef.current) {
            clearTimeout(graceTimerRef.current);
            return;
          }
        }
      } catch (err) {
        console.warn('[reset-password] Error reading initial URL:', err);
      }

      // 4. Source D: Fallback check only when recovery flag was already raised by PASSWORD_RECOVERY/deep link
      if (useAuthStore.getState().isPasswordRecovery) {
        const { data } = await authService.getSession();
        if (data?.session) {
          setSessionError(null);
          setIsVerifying(false);
          isResolvedRef.current = true;
          if (graceTimerRef.current) clearTimeout(graceTimerRef.current);
        }
      }
    };

    evaluateRecovery();

    // 5. Source E: Deep-link event listener while screen is active
    const linkSubscription = Linking.addEventListener('url', async ({ url }) => {
      if (!isMounted || !url || !url.includes('reset-password')) return;

      const parsed = parseRecoveryUrl(url);
      const handled = await processCandidate(toCandidateFromParsed(parsed));
      if (handled && graceTimerRef.current) {
        clearTimeout(graceTimerRef.current);
      }
    });

    return () => {
      isMounted = false;
      if (graceTimerRef.current) {
        clearTimeout(graceTimerRef.current);
      }
      linkSubscription.remove();
    };
  }, [searchParams, processCandidate, toCandidateFromParsed]);

  // ── Handle Password Submission ───────────────────────────────────────────
  const handleSubmit = useCallback(async () => {
    if (isSubmittingRef.current || !validation.isValid) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setFormError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const { error } = await authService.updatePassword(newPassword.trim());

      if (error) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setFormError(
          error.message || 'Could not update password. Please check your connection and try again.',
        );
        return;
      }

      // Password updated successfully
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setIsSuccess(true);

      // Cleanly end recovery mode and sign out of the temporary recovery session
      useAuthStore.getState().setIsPasswordRecovery(false);
      useAuthStore.getState().setRecoveryUrl(null);
      await authService.signOut();
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setFormError('An unexpected error occurred while resetting your password.');
    } finally {
      setIsSubmitting(false);
      isSubmittingRef.current = false;
    }
  }, [newPassword, validation.isValid]);

  // ── Render: Verifying State ──────────────────────────────────────────────
  if (isVerifying) {
    return (
      <ScreenContainer>
        <View style={styles.centerContainer}>
          <ActivityIndicator color={colors.purple[400]} size="large" />
          <Text style={styles.verifyingTitle}>Verifying Security Link...</Text>
          <Text style={styles.verifyingBody}>Authenticating your password recovery session.</Text>
        </View>
      </ScreenContainer>
    );
  }

  // ── Render: Session / Token Error State ──────────────────────────────────
  if (sessionError) {
    return (
      <ScreenContainer>
        <View style={styles.centerContainer}>
          <Text style={styles.errorEmoji}>⚠️</Text>
          <Text style={styles.title}>Recovery Link Error</Text>
          <Text style={styles.body}>{sessionError}</Text>

          <Button
            size="lg"
            style={styles.fullBtn}
            variant="primary"
            onPress={async () => {
              await authService.signOut().catch(() => {});
              useAuthStore.getState().setSession(null);
              useAuthStore.getState().setIsPasswordRecovery(false);
              useAuthStore.getState().setRecoveryUrl(null);
              router.replace('/(auth)/forgot-password');
            }}
          >
            Request New Reset Link
          </Button>

          <Button
            size="lg"
            style={styles.fullBtn}
            variant="ghost"
            onPress={async () => {
              await authService.signOut().catch(() => {});
              useAuthStore.getState().setSession(null);
              useAuthStore.getState().setIsPasswordRecovery(false);
              useAuthStore.getState().setRecoveryUrl(null);
              router.replace('/(auth)/login');
            }}
          >
            Back to Sign In
          </Button>
        </View>
      </ScreenContainer>
    );
  }

  // ── Render: Success State ────────────────────────────────────────────────
  if (isSuccess) {
    return (
      <ScreenContainer>
        <View style={styles.centerContainer}>
          <Text style={styles.successEmoji}>🎉</Text>
          <Text style={styles.title}>Password Updated</Text>
          <Text style={styles.body}>
            Your password has been successfully reset. You can now sign in with your new
            credentials.
          </Text>

          <Button
            size="lg"
            style={styles.fullBtn}
            variant="primary"
            onPress={() => {
              useAuthStore.getState().setIsPasswordRecovery(false);
              useAuthStore.getState().setRecoveryUrl(null);
              router.replace('/(auth)/login');
            }}
          >
            Sign In with New Password
          </Button>
        </View>
      </ScreenContainer>
    );
  }

  // ── Render: Reset Password Form ──────────────────────────────────────────
  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Button
            size="sm"
            style={styles.backBtn}
            variant="ghost"
            onPress={async () => {
              await authService.signOut().catch(() => {});
              useAuthStore.getState().setSession(null);
              useAuthStore.getState().setIsPasswordRecovery(false);
              useAuthStore.getState().setRecoveryUrl(null);
              router.replace('/(auth)/login');
            }}
          >
            ← Cancel
          </Button>

          <Text style={styles.title}>SET NEW PASSWORD</Text>
          <Text style={styles.subtitle}>
            Enter and confirm your new secure account password below.
          </Text>

          <GlassCard style={styles.card}>
            {formError && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{formError}</Text>
              </View>
            )}

            <AppTextInput
              isPassword
              autoCapitalize="none"
              autoCorrect={false}
              floatingLabel={false}
              label="New Password"
              placeholder="Enter new password"
              returnKeyType="next"
              testID="new-password-input"
              value={newPassword}
              onChangeText={setNewPassword}
            />

            <View style={styles.inputSpacing} />

            <AppTextInput
              isPassword
              autoCapitalize="none"
              autoCorrect={false}
              floatingLabel={false}
              label="Confirm New Password"
              placeholder="Confirm new password"
              returnKeyType="done"
              testID="confirm-password-input"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              onSubmitEditing={handleSubmit}
            />

            {/* Live Password Strength Requirements */}
            <View style={styles.checklistContainer}>
              <Text style={styles.checklistTitle}>PASSWORD REQUIREMENTS</Text>

              <View style={styles.checkItem}>
                <Text style={validation.hasMinLength ? styles.checkPass : styles.checkMuted}>
                  {validation.hasMinLength ? '✓' : '○'}
                </Text>
                <Text style={[styles.checkText, validation.hasMinLength && styles.checkTextPass]}>
                  At least 8 characters
                </Text>
              </View>

              <View style={styles.checkItem}>
                <Text style={validation.hasUppercase ? styles.checkPass : styles.checkMuted}>
                  {validation.hasUppercase ? '✓' : '○'}
                </Text>
                <Text style={[styles.checkText, validation.hasUppercase && styles.checkTextPass]}>
                  At least one uppercase letter (A-Z)
                </Text>
              </View>

              <View style={styles.checkItem}>
                <Text style={validation.hasNumber ? styles.checkPass : styles.checkMuted}>
                  {validation.hasNumber ? '✓' : '○'}
                </Text>
                <Text style={[styles.checkText, validation.hasNumber && styles.checkTextPass]}>
                  At least one number (0-9)
                </Text>
              </View>

              <View style={styles.checkItem}>
                <Text style={validation.matchesConfirm ? styles.checkPass : styles.checkMuted}>
                  {validation.matchesConfirm ? '✓' : '○'}
                </Text>
                <Text style={[styles.checkText, validation.matchesConfirm && styles.checkTextPass]}>
                  Passwords match
                </Text>
              </View>
            </View>

            <View style={styles.buttonSpacing} />

            <Button
              disabled={!validation.isValid || isSubmitting}
              isLoading={isSubmitting}
              size="lg"
              testID="save-password-btn"
              onPress={handleSubmit}
            >
              Save New Password
            </Button>
          </GlassCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 16,
  },
  backBtn: {
    alignSelf: 'flex-start',
    marginBottom: 20,
  },
  title: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 32,
    color: colors.text.primary,
    letterSpacing: 1.5,
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 24,
  },
  card: {
    marginTop: 0,
  },
  inputSpacing: {
    height: 14,
  },
  buttonSpacing: {
    height: 18,
  },
  checklistContainer: {
    marginTop: 18,
    padding: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    gap: 8,
  },
  checklistTitle: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 11,
    color: colors.text.muted,
    letterSpacing: 1,
    marginBottom: 4,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkPass: {
    color: colors.semantic.success,
    fontSize: 14,
    fontWeight: 'bold',
  },
  checkMuted: {
    color: colors.text.muted,
    fontSize: 14,
  },
  checkText: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
    color: colors.text.secondary,
  },
  checkTextPass: {
    color: colors.text.primary,
  },
  errorBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.semantic.danger,
  },
  errorBannerText: {
    color: colors.semantic.danger,
    fontFamily: fontFamily.inter.regular,
    fontSize: 13,
  },
  verifyingTitle: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 24,
    color: colors.text.primary,
    marginTop: 12,
  },
  verifyingBody: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  errorEmoji: {
    fontSize: 60,
  },
  successEmoji: {
    fontSize: 60,
  },
  body: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 8,
  },
  fullBtn: {
    width: '100%',
  },
});
