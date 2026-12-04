/**
 * src/features/auth/hooks/useForgotPassword.ts
 */
import { useCallback, useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { authService } from '../services';

const schema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Enter a valid email address')
    .transform((val) => val.trim().toLowerCase()),
});

export type ForgotPasswordFormData = z.infer<typeof schema>;

export function useForgotPassword() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const isSubmittingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const form = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
  });

  const startCooldown = useCallback((seconds = 60) => {
    setCooldown(seconds);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  const submit = useCallback(
    async (data: ForgotPasswordFormData) => {
      if (isSubmittingRef.current || (cooldown > 0 && isSuccess)) return;
      isSubmittingRef.current = true;
      setServerError(null);
      setIsLoading(true);

      try {
        const cleanEmail = data.email.trim().toLowerCase();
        // Canonical redirect URI matching Supabase redirect URLs & AndroidManifest intent filters
        const redirectUrl = 'realleveling://reset-password';

        const { error } = await authService.resetPasswordForEmail(cleanEmail, redirectUrl);

        if (error) {
          // Check for rate limiting
          if (error.message?.toLowerCase().includes('rate') || (error as any).status === 429) {
            setServerError(
              'Too many reset attempts. Please wait a few minutes before trying again.',
            );
            return;
          }
          // Check for network errors
          if (
            error.message?.toLowerCase().includes('network') ||
            error.message?.toLowerCase().includes('failed to fetch')
          ) {
            setServerError(
              'Unable to connect. Please check your internet connection and try again.',
            );
            return;
          }
          // For all other errors, behave securely: display success message to protect account privacy
        }

        setIsSuccess(true);
        startCooldown(60);
      } catch {
        setServerError('Network error. Please check your internet connection.');
      } finally {
        setIsLoading(false);
        isSubmittingRef.current = false;
      }
    },
    [cooldown, isSuccess, startCooldown],
  );

  return {
    form,
    submit,
    isLoading,
    serverError,
    isSuccess,
    cooldown,
    canResend: cooldown === 0,
  };
}
