/**
 * app/(app)/_layout.tsx — Protected App Route Group Layout
 *
 * Guards all app routes — redirects unauthenticated users to login.
 * This is the authentication wall between the public and private app.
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

export default function AppLayout() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const isOnboarded = useAuthStore(selectIsOnboarded);

  // Block navigation until auth state is known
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

  // Not logged in — redirect to login screen
  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!isOnboarded) {
    const resumeRoute = getResumeOnboardingRoute(useOnboardingStore.getState());
    return <Redirect href={resumeRoute} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: '#03030A' },
      }}
    />
  );
}
