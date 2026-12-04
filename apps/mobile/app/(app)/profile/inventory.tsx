import React from 'react';
import { InventoryScreen } from '@/screens/InventoryScreen';
import { Stack } from 'expo-router';

export default function ProfileInventoryRoute() {
  return (
    <>
      <Stack.Screen options={{ title: 'Inventory', headerBackTitle: 'Profile' }} />
      <InventoryScreen />
    </>
  );
}
