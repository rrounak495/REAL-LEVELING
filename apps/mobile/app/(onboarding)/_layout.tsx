/**
 * app/(onboarding)/_layout.tsx — Onboarding Guard
 *
 * Guards the onboarding flow:
 * - Unauthenticated users → redirect to welcome
 * - Users who have already completed onboarding → redirect to main app
 * - Users in onboarding → show the flow
 *
 * onboarding_completed_at in the profile determines completion.
 * We read this from the auth store's user metadata (set after upsert).
 */
import { Redirect, Stack } from 'expo-router';
import { useAuthStore, selectIsAuthenticated, selectIsOnboarded } from '@store';

import { View, ActivityIndicator } from 'react-native';

export default function OnboardingLayout() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const isOnboarded = useAuthStore(selectIsOnboarded);

  // Wait for auth to initialize — dark loading view prevents white flash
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

  // Not logged in — send back to login screen (never allow unauthenticated access to onboarding)
  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  // If user metadata indicates onboarding was already completed, skip to app
  if (isOnboarded) {
    return <Redirect href="/(app)/(tabs)/" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: '#03030A' },
      }}
    >
      <Stack.Screen name="username" />
      <Stack.Screen name="avatar" />
      <Stack.Screen name="goals" />
      <Stack.Screen name="experience" />
      <Stack.Screen name="discover" />
      <Stack.Screen name="permissions" />
    </Stack>
  );
}
