import { CreateTicketScreen } from '@/features/support/screens/CreateTicketScreen';
import { Stack } from 'expo-router';

export default function CreateTicketRoute() {
  return (
    <>
      <Stack.Screen options={{ title: 'Create Ticket' }} />
      <CreateTicketScreen />
    </>
  );
}
