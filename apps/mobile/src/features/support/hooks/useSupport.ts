import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth.store';

export const supportKeys = {
  all: ['support'] as const,
  faqs: () => [...supportKeys.all, 'faqs'] as const,
  tickets: (userId: string | null) => [...supportKeys.all, 'tickets', userId] as const,
  ticket: (ticketId: string) => [...supportKeys.all, 'ticket', ticketId] as const,
  messages: (ticketId: string) => [...supportKeys.all, 'messages', ticketId] as const,
};

export function useFAQs() {
  return useQuery({
    queryKey: supportKeys.faqs(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('faqs')
        .select('*')
        .eq('is_published', true)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      return data || [];
    },
  });
}

export function useMyTickets() {
  const userId = useAuthStore((s) => s.user?.id);

  return useQuery({
    queryKey: supportKeys.tickets(userId || null),
    queryFn: async () => {
      if (!userId) throw new Error('Not authenticated');
      const { data, error } = await supabase
        .from('support_tickets')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!userId,
  });
}

export function useTicketDetails(ticketId: string) {
  return useQuery({
    queryKey: supportKeys.ticket(ticketId),
    queryFn: async () => {
      if (!ticketId) throw new Error('No ticket ID');
      const { data, error } = await supabase
        .from('support_tickets')
        .select('*')
        .eq('id', ticketId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!ticketId,
  });
}

export function useTicketMessages(ticketId: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: supportKeys.messages(ticketId),
    queryFn: async () => {
      if (!ticketId) throw new Error('No ticket ID');
      const { data, error } = await supabase
        .from('support_messages')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!ticketId,
  });

  // Supabase Realtime Subscription for incoming messages
  useEffect(() => {
    if (!ticketId) return;

    const channelName = `realtime:support_messages:${ticketId}:${Math.random().toString(36).substring(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'support_messages',
          filter: `ticket_id=eq.${ticketId}`,
        },
        (payload) => {
          if (!payload.new) return;
          queryClient.setQueryData(supportKeys.messages(ticketId), (oldMessages: any[] = []) => {
            if (oldMessages.some((msg) => msg.id === payload.new.id)) {
              return oldMessages;
            }
            return [...oldMessages, payload.new];
          });
          queryClient.invalidateQueries({ queryKey: supportKeys.ticket(ticketId) });
        },
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch {
        // silent cleanup failure
      }
    };
  }, [ticketId, queryClient]);

  return query;
}

export function useCreateTicket() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);

  return useMutation({
    mutationFn: async (params: { subject: string; category: string; description: string }) => {
      if (!userId) throw new Error('Not authenticated');

      const { data, error } = await (supabase.rpc as any)('create_support_ticket', {
        p_subject: params.subject,
        p_category: params.category,
        p_message: params.description,
        p_priority: 'normal',
      });

      if (error) {
        if (error.message && error.message.includes('Rate limit exceeded')) {
          throw new Error("You've reached today's support request limit. Please try again later.");
        }
        throw error;
      }

      // The RPC returns { success: true, ticket_id: UUID }
      return { id: (data as any)?.ticket_id };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: supportKeys.tickets(userId || null) });
    },
  });
}

export function useSendSupportMessage() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);

  return useMutation({
    mutationFn: async (params: { ticketId: string; message: string }) => {
      if (!userId) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('support_messages')
        .insert({
          ticket_id: params.ticketId,
          sender_id: userId,
          message: params.message,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: supportKeys.messages(variables.ticketId) });
      queryClient.invalidateQueries({ queryKey: supportKeys.ticket(variables.ticketId) });
      queryClient.invalidateQueries({ queryKey: supportKeys.tickets(userId || null) });
    },
  });
}

export function useCloseTicket() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);

  return useMutation({
    mutationFn: async (ticketId: string) => {
      if (!userId) throw new Error('Not authenticated');

      const { data, error } = await (supabase.rpc as any)('close_support_ticket', {
        p_ticket_id: ticketId,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (_, ticketId) => {
      queryClient.invalidateQueries({ queryKey: supportKeys.ticket(ticketId) });
      queryClient.invalidateQueries({ queryKey: supportKeys.tickets(userId || null) });
    },
  });
}
