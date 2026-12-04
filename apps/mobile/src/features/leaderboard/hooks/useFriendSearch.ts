import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { repositories } from '@/db/repositories';
import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';
import type { FriendshipRow } from '@/types/social.types';
import type { IncomingFriendRequestItem } from '@/db/repositories/supabase/SocialRepository';

export type { IncomingFriendRequestItem };

export function useSearchHunters(searchQuery: string, currentUserId?: string | null) {
  const trimmed = searchQuery.trim();
  return useQuery<LeaderboardUser[]>({
    queryKey: ['hunters', 'search', trimmed.toLowerCase(), currentUserId || 'anon'],
    queryFn: async () => {
      if (!trimmed) return [];
      const res = await repositories.progression.searchHunters(
        trimmed,
        10,
        currentUserId || undefined,
      );
      if (!res.success) throw res.error;
      return res.data;
    },
    enabled: trimmed.length > 0,
    staleTime: 1000 * 20, // 20s cache
  });
}

export function useUserFriendships(userId?: string | null, enabled = true) {
  return useQuery<FriendshipRow[]>({
    queryKey: ['friendships', userId || ''],
    queryFn: async () => {
      if (!userId) return [];
      const res = await repositories.social.getUserFriendships(userId);
      if (!res.success) throw res.error;
      return res.data;
    },
    enabled: Boolean(userId) && enabled,
    staleTime: 1000 * 30, // 30s cache
    refetchOnWindowFocus: false,
  });
}

export function useIncomingFriendRequests(userId?: string | null) {
  return useQuery<IncomingFriendRequestItem[]>({
    queryKey: ['friendships', 'incoming', userId || ''],
    queryFn: async () => {
      if (!userId) return [];
      const res = await repositories.social.getIncomingFriendRequests(userId);
      if (!res.success) throw res.error;
      return res.data;
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 15, // 15s cache
    refetchOnWindowFocus: false,
  });
}

export function useSendFriendRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, targetUserId }: { userId: string; targetUserId: string }) => {
      const res = await repositories.social.sendFriendRequest(userId, targetUserId);
      if (!res.success) throw res.error;
      return res.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['friendships', variables.userId] });
      queryClient.invalidateQueries({ queryKey: ['friendships', 'incoming'] });
      queryClient.invalidateQueries({ queryKey: ['friendships'] });
      queryClient.invalidateQueries({ queryKey: ['hunters', 'search'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useAcceptFriendRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ requestId, userId }: { requestId: string; userId: string }) => {
      const res = await repositories.social.acceptFriendRequest(requestId, userId);
      if (!res.success) throw res.error;
      return res.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['friendships', variables.userId] });
      queryClient.invalidateQueries({ queryKey: ['friendships', 'incoming'] });
      queryClient.invalidateQueries({ queryKey: ['friendships'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard', 'friends'] });
      queryClient.invalidateQueries({ queryKey: ['hunters', 'search'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useRemoveFriend() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, friendId }: { userId: string; friendId: string }) => {
      const res = await repositories.social.removeFriend(userId, friendId);
      if (!res.success) throw res.error;
      return res.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['friendships', variables.userId] });
      queryClient.invalidateQueries({ queryKey: ['friendships', 'incoming'] });
      queryClient.invalidateQueries({ queryKey: ['friendships'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard', 'friends'] });
      queryClient.invalidateQueries({ queryKey: ['hunters', 'search'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useDeclineFriendRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ requestId }: { requestId: string; userId?: string }) => {
      const res = await repositories.social.declineFriendRequest(requestId);
      if (!res.success) throw res.error;
      return res.data;
    },
    onSuccess: (_, variables) => {
      if (variables.userId) {
        queryClient.invalidateQueries({ queryKey: ['friendships', variables.userId] });
      }
      queryClient.invalidateQueries({ queryKey: ['friendships', 'incoming'] });
      queryClient.invalidateQueries({ queryKey: ['friendships'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard', 'friends'] });
      queryClient.invalidateQueries({ queryKey: ['hunters', 'search'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}
