import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { repositories } from '@/core/di/RepositoryProvider';
import { useAuthStore } from '@/store/auth.store';
import { type RewardHistoryRow } from '@/db/repositories/supabase/RewardsHistoryRepository';

const PAGE_SIZE = 20;

export const progressKeys = {
  all: ['progress'] as const,
  history: (userId: string) => [...progressKeys.all, 'history', userId] as const,
  today: (userId: string) => [...progressKeys.all, 'today', userId] as const,
  chapter: (userId: string) => [...progressKeys.all, 'chapter', userId] as const,
};

export function useRewardsHistoryInfiniteQuery() {
  const user = useAuthStore((state) => state.user);

  return useInfiniteQuery({
    queryKey: progressKeys.history(user?.id ?? ''),
    initialPageParam: 0,
    queryFn: async ({ pageParam = 0 }) => {
      if (!user?.id) throw new Error('No user');
      const res = await repositories.rewardsHistory.getHistoryPaginated(
        user.id,
        pageParam as number,
        PAGE_SIZE,
      );
      if (!res.success) throw res.error;
      return res.data;
    },
    getNextPageParam: (lastPage: RewardHistoryRow[], allPages) => {
      // If we received fewer items than PAGE_SIZE, we've reached the end
      if (lastPage.length < PAGE_SIZE) return undefined;
      return allPages.length; // Next page index
    },
    enabled: !!user?.id,
  });
}

export function useTodayProgressQuery() {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: progressKeys.today(user?.id ?? ''),
    queryFn: async () => {
      if (!user?.id) throw new Error('No user');

      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      const res = await repositories.rewardsHistory.getTodayProgress(
        user.id,
        startOfDay.toISOString(),
        endOfDay.toISOString(),
      );
      if (!res.success) throw res.error;
      return res.data; // { xp, count }
    },
    enabled: !!user?.id,
  });
}

export function useChapterProgressQuery() {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: progressKeys.chapter(user?.id ?? ''),
    queryFn: async () => {
      if (!user?.id) throw new Error('No user');
      const res = await repositories.journey.getActiveJourney(user.id);
      if (!res.success) throw res.error;
      return res.data;
    },
    enabled: !!user?.id,
  });
}
