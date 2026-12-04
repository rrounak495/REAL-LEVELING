/**
 * app/(auth)/forgot-password.tsx — Forgot Password Screen
 */
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Button } from '@/components/ui/Button';
import { AppTextInput } from '@/components/ui/TextInput';
import { GlassCard } from '@/components/ui/GlassCard';
import { useForgotPassword } from '@/features/auth/hooks/useForgotPassword';
import { colors, fontFamily } from '@theme';

export default function ForgotPasswordScreen() {
  const { form, submit, isLoading, serverError, isSuccess, cooldown, canResend } =
    useForgotPassword();
  const {
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const currentEmail = watch('email') ?? '';

  if (isSuccess) {
    return (
      <ScreenContainer>
        <View style={styles.centerContainer}>
          <Text style={styles.successEmoji}>✉️</Text>
          <Text style={styles.title}>Check Your Email</Text>

          {currentEmail ? (
            <View style={styles.emailPill}>
              <Text numberOfLines={1} style={styles.emailText}>
                {currentEmail}
              </Text>
            </View>
          ) : null}

          <Text style={styles.body}>
            If an account exists with this email address, we have sent a secure password reset link.
            {'\n\n'}
            Please tap the link on this device to reset your password. If you don't receive it
            within a few minutes, check your spam or junk folder.
          </Text>

          <Button
            disabled={!canResend || isLoading}
            isLoading={isLoading}
            size="lg"
            style={styles.btn}
            variant="outline"
            onPress={() => submit(form.getValues())}
          >
            {cooldown > 0 ? `Resend Link (${cooldown}s)` : 'Resend Link'}
          </Button>

          <Button
            size="lg"
            style={styles.btn}
            variant="primary"
            onPress={() => router.replace('/(auth)/login')}
          >
            Back to Sign In
          </Button>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.container}>
        <Button size="sm" style={styles.backBtn} variant="ghost" onPress={() => router.back()}>
          ← Back
        </Button>

        <Text style={styles.title}>Reset Password</Text>
        <Text style={styles.body}>
          Enter your registered email address and we'll send you a link to reset your password.
        </Text>

        <GlassCard style={styles.card}>
          {serverError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{serverError}</Text>
            </View>
          )}

          <AppTextInput
            autoCapitalize="none"
            errorMessage={errors.email?.message}
            floatingLabel={false}
            keyboardType="email-address"
            label="Email"
            returnKeyType="done"
            testID="forgot-email-input"
            value={currentEmail}
            onChangeText={(t) => setValue('email', t)}
            onSubmitEditing={handleSubmit(submit)}
          />

          <View style={styles.spacing} />

          <Button
            disabled={isLoading}
            isLoading={isLoading}
            size="lg"
            testID="forgot-submit-btn"
            onPress={handleSubmit(submit)}
          >
            Send Reset Link
          </Button>
        </GlassCard>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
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
    marginBottom: 24,
  },
  title: {
    fontFamily: fontFamily.rajdhani.bold,
    fontSize: 32,
    color: colors.text.primary,
    marginBottom: 8,
    textAlign: 'center',
  },
  emailPill: {
    backgroundColor: 'rgba(139, 60, 247, 0.15)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(139, 60, 247, 0.3)',
    maxWidth: '100%',
  },
  emailText: {
    fontFamily: fontFamily.mono.semiBold,
    fontSize: 14,
    color: colors.purple[300],
  },
  body: {
    fontFamily: fontFamily.inter.regular,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 8,
  },
  card: {
    marginTop: 0,
  },
  spacing: {
    height: 12,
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
  successEmoji: {
    fontSize: 64,
  },
  btn: {
    width: '100%',
    marginTop: 4,
  },
});
