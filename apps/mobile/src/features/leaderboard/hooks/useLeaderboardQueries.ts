import { useQuery } from '@tanstack/react-query';
import { repositories } from '@/db/repositories';
import type { LeaderboardUser } from '@/db/repositories/supabase/ProgressionRepository';

const LEADERBOARD_STALE_TIME = 1000 * 60 * 5; // 5 minutes
const LEADERBOARD_GC_TIME = 1000 * 60 * 15; // 15 minutes

export function useGlobalLeaderboard(searchQuery?: string) {
  const normalizedSearch = (searchQuery || '').trim();
  return useQuery<LeaderboardUser[]>({
    queryKey: ['leaderboard', 'global', normalizedSearch],
    queryFn: async () => {
      const res = await repositories.progression.getGlobalLeaderboard(
        50,
        normalizedSearch || undefined,
      );
      if (!res.success) {
        throw res.error;
      }
      return res.data;
    },
    staleTime: LEADERBOARD_STALE_TIME,
    gcTime: LEADERBOARD_GC_TIME,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
  });
}

export function useUserLeaderboardRank(userId?: string | null) {
  return useQuery<LeaderboardUser | null>({
    queryKey: ['leaderboard', 'user', userId || ''],
    queryFn: async () => {
      if (!userId) return null;
      const res = await repositories.progression.getUserLeaderboardPosition(userId);
      if (!res.success) {
        throw res.error;
      }
      return res.data;
    },
    enabled: Boolean(userId),
    staleTime: LEADERBOARD_STALE_TIME,
    gcTime: LEADERBOARD_GC_TIME,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
  });
}

export function useFriendsLeaderboard(
  userId?: string | null,
  searchQuery?: string,
  enabled = true,
) {
  return useQuery<LeaderboardUser[]>({
    queryKey: ['leaderboard', 'friends', userId || '', searchQuery || ''],
    queryFn: async () => {
      if (!userId) return [];
      const res = await repositories.progression.getFriendsLeaderboard(userId, 50, searchQuery);
      if (!res.success) {
        throw res.error;
      }
      return res.data;
    },
    enabled: Boolean(userId) && enabled,
    staleTime: LEADERBOARD_STALE_TIME,
    gcTime: LEADERBOARD_GC_TIME,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
  });
}
