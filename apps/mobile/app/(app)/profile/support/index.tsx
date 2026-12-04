import { HelpSupportScreen } from '@/features/support/screens/HelpSupportScreen';
import { Stack } from 'expo-router';

export default function SupportRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <HelpSupportScreen />
    </>
  );
}
