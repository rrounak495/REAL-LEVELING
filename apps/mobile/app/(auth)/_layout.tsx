/**
 * app/(auth)/_layout.tsx — Auth Route Group Layout
 *
 * Guards auth screens:
 * - Shows welcome.tsx as the default screen
 * - Redirects authenticated users who have completed onboarding to (app)
 * - Redirects authenticated users who have NOT completed onboarding to (onboarding)
 * - Preserves password recovery flow without redirect loops
 */
import { Redirect, Stack } from 'expo-router';
import {
  useAuthStore,
  selectIsAuthenticated,
  selectIsOnboarded,
  useOnboardingStore,
  getResumeOnboardingRoute,
} from '@store';

import { View, ActivityIndicator } from 'react-native';

export default function AuthLayout() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const isOnboarded = useAuthStore(selectIsOnboarded);
  const isPasswordRecovery = useAuthStore((s) => s.isPasswordRecovery);

  // Wait for session check to complete — render dark loading view instead of null to prevent white flash
  if (!isInitialized) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#03030A',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <ActivityIndicator color="#B200FF" size="large" />
      </View>
    );
  }

  // If user is undergoing password recovery, always send to dedicated Reset Password screen
  if (isPasswordRecovery) {
    return <Redirect href="/reset-password" />;
  }

  // Authenticated users should not see auth screens
  if (isAuthenticated) {
    if (isOnboarded) {
      return <Redirect href="/(app)/(tabs)/" />;
    }
    const resumeRoute = getResumeOnboardingRoute(useOnboardingStore.getState());
    return <Redirect href={resumeRoute} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: '#03030A' },
      }}
    >
      <Stack.Screen name="welcome" />
      <Stack.Screen name="login" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="register" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="forgot-password" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}
