import { useLocalSearchParams, Stack } from 'expo-router';
import { TicketConversationScreen } from '@/features/support/screens/TicketConversationScreen';

export default function TicketDetailRoute() {
  const { id } = useLocalSearchParams();

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <TicketConversationScreen ticketId={id as string} />
    </>
  );
}
