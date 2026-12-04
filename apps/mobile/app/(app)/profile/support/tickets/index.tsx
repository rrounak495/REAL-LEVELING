import { MyTicketsScreen } from '@/features/support/screens/MyTicketsScreen';
import { Stack } from 'expo-router';

export default function MyTicketsRoute() {
  return (
    <>
      <Stack.Screen options={{ title: 'My Tickets' }} />
      <MyTicketsScreen />
    </>
  );
}
