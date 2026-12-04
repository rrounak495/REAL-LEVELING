import { Redirect } from 'expo-router';
import {
  useAuthStore,
  selectIsAuthenticated,
  selectIsOnboarded,
  useOnboardingStore,
  getResumeOnboardingRoute,
} from '@store';
import { View, ActivityIndicator } from 'react-native';

export default function Index() {
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  const isOnboarded = useAuthStore(selectIsOnboarded);
  const isPasswordRecovery = useAuthStore((s) => s.isPasswordRecovery);

  // 1. Session check in progress — render dark loading state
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

  // Active password recovery flow — always open Reset Password
  if (isPasswordRecovery) {
    return <Redirect href="/reset-password" />;
  }

  // 2. CASE 1: USER IS NOT LOGGED IN -> Show WELCOME SCREEN
  if (!isAuthenticated) {
    return <Redirect href="/(auth)/welcome" />;
  }

  // 3. CASE 3: USER IS LOGGED IN AND ONBOARDING IS COMPLETE -> Open MAIN APP
  if (isOnboarded) {
    return <Redirect href="/(app)/(tabs)/" />;
  }

  // 4. CASE 2, 4 & 6: USER IS LOGGED IN BUT ONBOARDING IS INCOMPLETE -> Resume onboarding sequentially (defaults to Step 1 for fresh users)
  const resumeRoute = getResumeOnboardingRoute(useOnboardingStore.getState());
  return <Redirect href={resumeRoute} />;
}
