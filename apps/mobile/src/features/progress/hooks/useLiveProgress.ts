/* eslint-disable react-hooks/exhaustive-deps */
/**
 * src/features/progress/hooks/useLiveProgress.ts
 *
 * Aggregates real-time progress metrics from multiple stores for the Tasks screen
 * header and stat cards. Reads from dashboard, progression, and mission queries.
 */
import { useMemo } from 'react';
import { useDashboardStore } from '@/store/dashboard.store';
import { useProgressionStore } from '@/store/progression.store';
import { useActiveTasks, useCompletedTasks } from '@/features/quests/hooks/useMissionQueries';
import { useTodayProgressQuery } from '@/hooks/useProgressQueries';

export interface LiveProgressState {
  /** Percentage of today's tasks + missions completed (0-100) */
  completionPercentage: number;
  /** Header caption reflecting current progress */
  headerCaption: string;
  /** Number of items (personal tasks + missions) completed today */
  completedToday: number;
  /** Total active items for today */
  totalToday: number;
  /** Number of items completed this week */
  completedWeekly: number;
  /** Total weekly items */
  totalWeekly: number;
  /** Current streak in days */
  currentStreak: number | string;
  /** XP earned today */
  xpEarnedToday: number;
}

export function useLiveProgress(): LiveProgressState {
  const { progressData, streakState } = useDashboardStore();
  const { totalXp } = useProgressionStore();
  const { data: activeTasks = [] } = useActiveTasks();
  const { data: completedTasks = [] } = useCompletedTasks();
  const { data: todayProgress } = useTodayProgressQuery();

  return useMemo<LiveProgressState>(() => {
    // Authoritative XP earned today from rewards_history
    const xpEarnedToday = todayProgress?.xp ?? 0;

    const completedToday = completedTasks.length;
    const totalToday = activeTasks.length + completedTasks.length;

    const completionPercentage =
      totalToday > 0 ? Math.min((completedToday / totalToday) * 100, 100) : 0;

    const currentStreak =
      (streakState as any)?.current_streak ?? (streakState as any)?.currentDailyStreak ?? 0;

    let headerCaption = 'Complete your daily objectives';
    if (completionPercentage >= 100 && totalToday > 0) {
      headerCaption = 'All objectives complete — Outstanding!';
    } else if (completionPercentage >= 50) {
      headerCaption = `${Math.round(completionPercentage)}% complete — Keep pushing!`;
    } else if (completedToday > 0) {
      headerCaption = `${completedToday} of ${totalToday} objectives done`;
    }

    return {
      completionPercentage,
      headerCaption,
      completedToday,
      totalToday,
      completedWeekly: completedToday,
      totalWeekly: totalToday,
      currentStreak,
      xpEarnedToday,
    };
  }, [progressData, streakState, activeTasks, completedTasks, totalXp, todayProgress]);
}
