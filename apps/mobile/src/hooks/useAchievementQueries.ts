import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { repositories } from '@/db/repositories';
import { useAuthStore } from '@/store/auth.store';
import { supabase } from '@/lib/supabase';
import {
  type AchievementRow,
  type UserAchievementRow,
} from '@/db/repositories/supabase/AchievementRepository';
import { useProgressionStore } from '@/store/progression.store';

export const achievementKeys = {
  all: ['achievements'] as const,
  list: (userId: string) => [...achievementKeys.all, userId] as const,
};

export interface StreakMilestoneDef {
  days: number;
  name: string;
  description: string;
}

export const STREAK_MILESTONES: readonly StreakMilestoneDef[] = [
  { days: 7, name: '7 Day Streak', description: 'Maintain a 7 day streak' },
  { days: 14, name: '14 Day Streak', description: 'Maintain a 14 day streak' },
  { days: 30, name: '30 Day Streak', description: 'Maintain a 30 day streak' },
  { days: 60, name: '60 Day Streak', description: 'Maintain a 60 day streak' },
  { days: 90, name: '90 Day Streak', description: 'Maintain a 90 day streak' },
  { days: 180, name: '180 Day Streak', description: 'Maintain a 180 day streak' },
  { days: 365, name: '365 Day Streak', description: 'Maintain a 365 day streak' },
] as const;

export type MergedAchievement = AchievementRow & {
  isUnlocked: boolean;
  unlockedAt?: string;
  currentProgress: number;
  isSupersededMilestone?: boolean;
};

export function useAchievements() {
  const { user } = useAuthStore();
  const { currentLevel } = useProgressionStore();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user?.id) return;

    const userId = user.id;
    let invalidateTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleInvalidate = () => {
      if (invalidateTimer) clearTimeout(invalidateTimer);
      invalidateTimer = setTimeout(() => {
        invalidateTimer = null;
        queryClient.invalidateQueries({ queryKey: achievementKeys.list(userId) });
      }, 500);
    };

    const channelName = `achievements-sync-${userId}-${Math.random().toString(36).substring(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_achievements',
          filter: `user_id=eq.${userId}`,
        },
        scheduleInvalidate,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_stats',
          filter: `user_id=eq.${userId}`,
        },
        scheduleInvalidate,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_progression',
          filter: `id=eq.${userId}`,
        },
        scheduleInvalidate,
      )
      .subscribe();

    return () => {
      if (invalidateTimer) clearTimeout(invalidateTimer);
      try {
        supabase.removeChannel(channel);
      } catch {
        // silent cleanup failure
      }
    };
  }, [user?.id, queryClient]);

  return useQuery({
    queryKey: achievementKeys.list(user?.id || 'anon'),
    queryFn: async () => {
      if (!user) throw new Error('No user');

      // 1. Authoritative evaluation in Postgres to ensure any completed metrics are unlocked
      try {
        await repositories.achievements.evaluateAchievements(user.id);
      } catch (err) {
        // Non-fatal if evaluate RPC fails (e.g. offline/network hiccup)
        console.warn('Silent evaluateAchievements warning:', err);
      }

      // 2. Fetch fresh achievements, user unlocks, and stats
      const [achievementsRes, userAchievementsRes, statsRes] = await Promise.all([
        repositories.achievements.getAllAchievements(),
        repositories.achievements.getUserAchievements(user.id),
        repositories.stats.getStats(user.id),
      ]);

      if (!achievementsRes.success) {
        console.error('Failed to load achievements:', achievementsRes.error);
        throw new Error('Failed to load achievements');
      }

      const rawAchievements = achievementsRes.data || [];
      const userAchievements =
        userAchievementsRes.success && userAchievementsRes.data ? userAchievementsRes.data : [];
      const unlockedMap = new Map<string, UserAchievementRow>(
        userAchievements.map((ua) => [ua.achievement_id, ua]),
      );

      // Graceful fallback for stats if user_stats record is missing or during network transition
      const stats =
        statsRes.success && statsRes.data
          ? statsRes.data
          : ({
              total_pushups: 0,
              total_squats: 0,
              total_situps: 0,
              total_running_distance: '0',
              total_water_intake: '0',
              total_workouts: 0,
              longest_streak: 0,
              current_streak: 0,
            } as any);

      const effectiveCurrentStreak = Math.max(0, Number(stats.current_streak) || 0);
      const effectiveLongestStreak = Math.max(0, Number(stats.longest_streak) || 0);

      // 3. Map DB streak achievement rows by requirement_value
      const dbStreakMap = new Map<number, AchievementRow>();
      for (const ach of rawAchievements) {
        if (ach.requirement_type === 'longest_streak') {
          dbStreakMap.set(ach.requirement_value, ach);
        }
      }

      // 4. Resolve which streak milestone days are unlocked for the user
      const unlockedMilestoneDays = new Set<number>();
      const unlockedAtMilestoneMap = new Map<number, string>();

      for (const m of STREAK_MILESTONES) {
        const dbAch = dbStreakMap.get(m.days);
        const unlockedRow = userAchievements.find(
          (ua) =>
            (dbAch && ua.achievement_id === dbAch.id) ||
            ua.achievement_id === `streak_milestone_${m.days}`,
        );

        if (unlockedRow) {
          unlockedMilestoneDays.add(m.days);
          if (unlockedRow.unlocked_at) {
            unlockedAtMilestoneMap.set(m.days, unlockedRow.unlocked_at);
          }
        } else if (effectiveLongestStreak >= m.days) {
          // If longest_streak reached target historically and all prior milestones unlocked
          const priorAllUnlocked = STREAK_MILESTONES.filter((p) => p.days < m.days).every((p) =>
            unlockedMilestoneDays.has(p.days),
          );
          if (priorAllUnlocked) {
            unlockedMilestoneDays.add(m.days);
          }
        }
      }

      // 5. Determine the current active progressive streak milestone
      const uncompletedMilestone = STREAK_MILESTONES.find(
        (m) => !unlockedMilestoneDays.has(m.days),
      );
      const allMilestonesCompleted = uncompletedMilestone === undefined;
      const lastMilestone = STREAK_MILESTONES[STREAK_MILESTONES.length - 1] as StreakMilestoneDef;
      const activeMilestone: StreakMilestoneDef = uncompletedMilestone ?? lastMilestone;

      // Active dynamic streak achievement object
      const activeDbAch = dbStreakMap.get(activeMilestone.days);
      const activeUnlockedAt = unlockedAtMilestoneMap.get(activeMilestone.days);
      const dynamicStreakAchievement: MergedAchievement = {
        id: activeDbAch?.id || `dynamic_streak_${activeMilestone.days}`,
        name: activeMilestone.name,
        description: activeMilestone.description,
        requirement_type: 'longest_streak',
        requirement_value: activeMilestone.days,
        xp_reward: 100, // Every streak milestone awards 100 XP only
        coin_reward: 0, // Strict zero coins
        gem_reward: 0,
        badge_id: activeDbAch?.badge_id || null,
        title_item_id: null,
        created_at: activeDbAch?.created_at || new Date().toISOString(),
        isUnlocked: allMilestonesCompleted,
        ...(activeUnlockedAt ? { unlockedAt: activeUnlockedAt } : {}),
        currentProgress: allMilestonesCompleted
          ? activeMilestone.days
          : Math.min(effectiveCurrentStreak, activeMilestone.days),
        isSupersededMilestone: false,
      };

      // Completed past streak milestones (for the completed filter tab)
      const supersededStreakAchievements: MergedAchievement[] = STREAK_MILESTONES.filter(
        (m) =>
          unlockedMilestoneDays.has(m.days) &&
          (!allMilestonesCompleted || m.days !== activeMilestone.days),
      ).map((m) => {
        const dbAch = dbStreakMap.get(m.days);
        const mUnlockedAt = unlockedAtMilestoneMap.get(m.days);
        return {
          id: dbAch?.id || `completed_streak_${m.days}`,
          name: m.name,
          description: m.description,
          requirement_type: 'longest_streak',
          requirement_value: m.days,
          xp_reward: 100,
          coin_reward: 0,
          gem_reward: 0,
          badge_id: dbAch?.badge_id || null,
          title_item_id: null,
          created_at: dbAch?.created_at || new Date().toISOString(),
          isUnlocked: true,
          ...(mUnlockedAt ? { unlockedAt: mUnlockedAt } : {}),
          currentProgress: m.days,
          isSupersededMilestone: true,
        };
      });

      // 6. Map non-streak achievements with strict authoritative reward policy
      const nonStreakAchievements: MergedAchievement[] = rawAchievements
        .filter((ach) => ach.requirement_type !== 'longest_streak')
        .map((ach) => {
          const unlocked = unlockedMap.get(ach.id);
          const isLevel10 =
            (ach.requirement_type === 'current_level' && ach.requirement_value === 10) ||
            ach.name.toLowerCase().includes('level 10');

          let progress = 0;
          switch (ach.requirement_type) {
            case 'total_pushups':
              progress = stats.total_pushups || 0;
              break;
            case 'total_squats':
              progress = stats.total_squats || 0;
              break;
            case 'total_running_distance':
              progress = Number(stats.total_running_distance || 0);
              break;
            case 'current_level':
              progress = currentLevel || 1;
              break;
            case 'total_workouts':
              progress = stats.total_workouts || 0;
              break;
            case 'total_water_intake':
              progress = Number(stats.total_water_intake || 0);
              break;
          }

          const isAchUnlocked = !!unlocked || progress >= ach.requirement_value;

          return {
            ...ach,
            xp_reward: isLevel10 ? 50 : 100, // Level 10 = 50 XP, all others = 100 XP
            coin_reward: 0, // Zero coins strictly
            gem_reward: 0,
            isUnlocked: isAchUnlocked,
            ...(unlocked?.unlocked_at ? { unlockedAt: unlocked.unlocked_at } : {}),
            currentProgress: isAchUnlocked
              ? ach.requirement_value
              : Math.min(progress, ach.requirement_value),
            isSupersededMilestone: false,
          };
        });

      // 7. Combine non-streak, active dynamic streak, and superseded completed streak achievements
      const merged: MergedAchievement[] = [
        ...nonStreakAchievements,
        dynamicStreakAchievement,
        ...supersededStreakAchievements,
      ];

      // Sort: Completed first (newest), then In Progress (highest % first), then Locked (by requirement)
      return merged.sort((a, b) => {
        if (a.isUnlocked && !b.isUnlocked) return -1;
        if (!a.isUnlocked && b.isUnlocked) return 1;
        if (a.isUnlocked && b.isUnlocked) {
          const timeA = a.unlockedAt ? new Date(a.unlockedAt).getTime() : 0;
          const timeB = b.unlockedAt ? new Date(b.unlockedAt).getTime() : 0;
          return timeB - timeA;
        }
        const pctA = a.currentProgress / (a.requirement_value || 1);
        const pctB = b.currentProgress / (b.requirement_value || 1);
        if (pctA !== pctB) return pctB - pctA;
        return a.requirement_value - b.requirement_value;
      });
    },
    enabled: !!user,
  });
}
