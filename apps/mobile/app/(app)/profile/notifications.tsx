import React from 'react';
import { Stack } from 'expo-router';
import { NotificationsScreen } from '@/features/settings/screens/NotificationsScreen';

export default function NotificationsRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <NotificationsScreen />
    </>
  );
}
