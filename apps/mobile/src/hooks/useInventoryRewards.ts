import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { repositories } from '@/db/repositories';
import type { RankMilestoneRewardsSummary } from '@/db/repositories/supabase/ProgressionRepository';
import { useAuthStore } from '@/store/auth.store';
import { useProgressionStore } from '@/store/progression.store';
import { supabase } from '@/lib/supabase';
import * as Haptics from 'expo-haptics';

export const milestoneRewardKeys = {
  all: ['milestoneRewards'] as const,
  user: (userId: string) => [...milestoneRewardKeys.all, userId] as const,
  pool: (level: number) => [...milestoneRewardKeys.all, 'pool', level] as const,
  rankMilestones: (userId: string) => ['rankMilestoneRewards', userId] as const,
};

export interface MilestoneRewardItem {
  id: string;
  name: string;
  description: string;
  category: string;
  rarity: string;
  required_level: number;
}

export interface UserMilestoneGrant {
  milestone_level: number;
  item_id: string;
  status: 'available' | 'claimed';
  item_name: string;
  item_category: string;
  item_description: string;
  unlocked_at: string;
  claimed_at?: string | null;
}

export function useInventoryRewards() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const { currentLevel, totalXp, fetchFromRemote } = useProgressionStore();

  const userId = user?.id;

  // Realtime subscription on user milestone rewards, progression, and inventory (debounced)
  useEffect(() => {
    if (!userId) return;

    let syncTimer: ReturnType<typeof setTimeout> | null = null;
    let needRemote = false;
    let needMilestoneUser = false;
    let needRankMilestones = false;
    let needInventory = false;

    const flushSync = () => {
      syncTimer = null;
      if (needRemote) {
        needRemote = false;
        void fetchFromRemote(userId, true);
      }
      if (needMilestoneUser) {
        needMilestoneUser = false;
        queryClient.invalidateQueries({ queryKey: milestoneRewardKeys.user(userId) });
      }
      if (needRankMilestones) {
        needRankMilestones = false;
        queryClient.invalidateQueries({ queryKey: milestoneRewardKeys.rankMilestones(userId) });
      }
      if (needInventory) {
        needInventory = false;
        queryClient.invalidateQueries({ queryKey: ['inventory'] });
      }
    };

    const scheduleSync = () => {
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(flushSync, 350);
    };

    const channelName = `inventory-sync-${userId}-${Math.random().toString(36).substring(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_milestone_rewards',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          needMilestoneUser = true;
          scheduleSync();
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_progression',
          filter: `id=eq.${userId}`,
        },
        () => {
          needRemote = true;
          needMilestoneUser = true;
          needRankMilestones = true;
          scheduleSync();
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'currency_ledger',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          needRemote = true;
          needRankMilestones = true;
          scheduleSync();
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_inventory',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          needInventory = true;
          scheduleSync();
        },
      )
      .subscribe();

    return () => {
      if (syncTimer) clearTimeout(syncTimer);
      try {
        supabase.removeChannel(channel);
      } catch {
        // silent cleanup failure
      }
    };
  }, [userId, queryClient, fetchFromRemote]);

  // Fetch the 9 candidate reward items from database
  const rewardPoolQuery = useQuery({
    queryKey: milestoneRewardKeys.pool(20),
    queryFn: async () => {
      const res = await repositories.inventory.getRewardPoolItems(20);
      if (!res.success) throw new Error(res.error?.message);
      return (res.data || []) as MilestoneRewardItem[];
    },
    staleTime: 1000 * 60 * 30, // 30 minutes
  });

  // Evaluate & fetch user's milestone reward grants
  const userMilestoneQuery = useQuery({
    queryKey: milestoneRewardKeys.user(userId || 'anon'),
    queryFn: async () => {
      if (!userId) return null;

      const res = await repositories.inventory.evaluateMilestoneRewards(userId);
      if (!res.success) throw new Error(res.error?.message);

      const list = (res.data || []) as UserMilestoneGrant[];
      // Return the Level 20 grant if present
      return list.find((g) => g.milestone_level === 20) || null;
    },
    enabled: !!userId,
  });

  // Read-only query for authoritative Rank Milestone Diamond rewards (R1-R8)
  // NEVER grants Diamonds on screen open; displays true backend ledger state.
  const rankMilestonesQuery = useQuery<RankMilestoneRewardsSummary | null>({
    queryKey: milestoneRewardKeys.rankMilestones(userId || 'anon'),
    queryFn: async () => {
      if (!userId) return null;
      const res = await repositories.progression.getRankMilestoneRewards(userId);
      if (!res.success) throw new Error(res.error?.message);
      return res.data;
    },
    enabled: !!userId,
  });

  // Explicit manual claim mutation for any 'unlocked' (uncredited) rank milestone
  const claimRankMilestoneMutation = useMutation({
    mutationFn: async (rankCode: string) => {
      if (!userId) throw new Error('Not authenticated');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const res = await repositories.progression.claimRankReward(userId, rankCode);
      if (!res.success) throw new Error(res.error?.message || 'Claim failed');
      if (res.data && res.data.success === false) {
        throw new Error(res.data.reason || 'Claim failed');
      }
      return res.data;
    },
    onSuccess: (data) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (typeof data?.new_diamonds === 'number') {
        useProgressionStore.setState((state) => {
          state.diamonds = data.new_diamonds!;
          state.lastSyncedAt = Date.now();
        });
      }
      if (userId) {
        queryClient.invalidateQueries({ queryKey: milestoneRewardKeys.rankMilestones(userId) });
      }
      fetchFromRemote();
    },
  });

  // Claim mutation
  const claimMutation = useMutation({
    mutationFn: async (milestoneLevel: number = 20) => {
      if (!userId) throw new Error('Not authenticated');

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const res = await repositories.inventory.claimMilestoneReward(milestoneLevel);
      if (!res.success) throw new Error(res.error?.message);
      return res.data;
    },
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (userId) {
        queryClient.invalidateQueries({ queryKey: milestoneRewardKeys.user(userId) });
        queryClient.invalidateQueries({ queryKey: ['inventory'] });
      }
    },
  });

  const milestoneReward = userMilestoneQuery.data;
  const isEligible = (currentLevel || 1) >= 20;
  const isAvailableToClaim = isEligible && milestoneReward?.status === 'available';
  const isClaimed = milestoneReward?.status === 'claimed';

  const refetch = async () => {
    await Promise.all([
      userMilestoneQuery.refetch(),
      rewardPoolQuery.refetch(),
      rankMilestonesQuery.refetch(),
      fetchFromRemote(),
    ]);
  };

  return {
    rewardPool: rewardPoolQuery.data || [],
    milestoneReward,
    rankMilestones: rankMilestonesQuery.data?.ranks || [],
    totalRankDiamondsEarned: rankMilestonesQuery.data?.total_rank_diamonds_earned ?? 0,
    maxRankDiamonds: rankMilestonesQuery.data?.max_rank_diamonds ?? 40,
    isLoadingRankMilestones: rankMilestonesQuery.isLoading,
    claimRankMilestone: (rankCode: string) => claimRankMilestoneMutation.mutate(rankCode),
    claimingRankCode: claimRankMilestoneMutation.isPending
      ? (claimRankMilestoneMutation.variables ?? null)
      : null,
    currentLevel: currentLevel || 1,
    totalXp: totalXp || 0,
    targetMilestoneLevel: 20,
    isEligible,
    isAvailableToClaim,
    isClaimed,
    isLoading:
      rewardPoolQuery.isLoading || userMilestoneQuery.isLoading || rankMilestonesQuery.isLoading,
    isRefetching:
      rewardPoolQuery.isRefetching ||
      userMilestoneQuery.isRefetching ||
      rankMilestonesQuery.isRefetching,
    claimReward: () => claimMutation.mutate(20),
    isClaiming: claimMutation.isPending,
    claimError: claimMutation.error,
    claimData: claimMutation.data,
    refetch,
  };
}
