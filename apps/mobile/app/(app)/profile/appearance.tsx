import React from 'react';
import { Stack } from 'expo-router';
import { AppearanceScreen } from '@/features/settings/screens/AppearanceScreen';

export default function AppearanceRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <AppearanceScreen />
    </>
  );
}
