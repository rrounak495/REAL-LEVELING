import React from 'react';
import { LiveSupportChatScreen } from './LiveSupportChatScreen';

export function TicketConversationScreen({ ticketId }: { ticketId: string }) {
  return <LiveSupportChatScreen ticketId={ticketId} />;
}
