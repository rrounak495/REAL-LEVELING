import { type SupabaseClient } from '@supabase/supabase-js';
import { type Database } from '../../../../types/database.types';
import { type ExtendedDatabase } from '../../../../types/extended-database.types';
import { type IStreakRepository } from '../../domain/repositories/IStreakRepository';
import { type StreakEntity } from '../../domain/models/StreakEntity';
import { type MomentumEntity } from '../../domain/models/MomentumEntity';
import { StreakCalculationEngine } from '../../domain/services/StreakCalculationEngine';

export class SupabaseStreakRepository implements IStreakRepository {
  private readonly supabase: SupabaseClient<ExtendedDatabase>;

  constructor(client: SupabaseClient<Database>) {
    this.supabase = client as unknown as SupabaseClient<ExtendedDatabase>;
  }

  async getStreak(userId: string, prefetchedCompletedDates?: string[]): Promise<any | null> {
    try {
      const { data, error } = await (this.supabase
        .from('user_stats')
        .select(
          'current_streak, longest_streak, streak_status, available_recoveries, last_activity_date',
        )
        .eq('user_id', userId)
        .single() as unknown as Promise<{ data: any; error: any }>);

      if (error) {
        if (error.code === 'PGRST116') return null; // No rows found
        console.error('[SupabaseStreakRepository] Failed to get streak:', error);
        return null;
      }

      // Use prefetched completed dates or query from rewards_history (authoritative ledger)
      const completedDates = prefetchedCompletedDates || (await this.getCompletedDates(userId));
      const authSummary = StreakCalculationEngine.calculateStreakFromDates(
        completedDates,
        StreakCalculationEngine.getTodayDateString(),
        data.last_activity_date,
        data.current_streak,
      );

      const effectiveStreak = authSummary.currentStreak;
      const effectiveLongest = Math.max(authSummary.longestStreak, data.longest_streak || 0);
      const effectiveLastActive = authSummary.lastCompletedDate || data.last_activity_date;

      return {
        userId,
        currentDailyStreak: effectiveStreak,
        current_streak: effectiveStreak,
        longestDailyStreak: effectiveLongest,
        longest_streak: effectiveLongest,
        currentWeeklyStreak: 0,
        currentMonthlyStreak: 0,
        status:
          authSummary.streakStatus === 'pending'
            ? 'ACTIVE'
            : data.streak_status === 'recovery_pending'
              ? 'RECOVERY_PENDING'
              : 'ACTIVE',
        streak_status: data.streak_status,
        availableRecoveries: data.available_recoveries ?? 1,
        available_recoveries: data.available_recoveries ?? 1,
        availableFreezes: 1,
        activeRecoveryType: null,
        lastActiveDate: effectiveLastActive,
        last_activity_date: effectiveLastActive,
        isTodayCompleted: authSummary.isTodayCompleted,
        isYesterdayCompleted: authSummary.isYesterdayCompleted,
        completedDates,
      };
    } catch (error) {
      console.error('[SupabaseStreakRepository] fetch error:', error);
      return null;
    }
  }

  async saveStreak(_streak: StreakEntity): Promise<void> {
    console.warn('[SupabaseStreakRepository] saveStreak is deprecated. Handled via backend RPCs.');
  }

  async recordActivity(userId: string): Promise<any> {
    const { data, error } = await (this.supabase.rpc as any)('record_daily_activity', {
      p_user_id: userId,
    });

    if (error) {
      console.error('[SupabaseStreakRepository] Failed to record activity:', error);
      throw error;
    }

    return data;
  }

  async recoverStreak(userId: string): Promise<any> {
    const { data, error } = await (this.supabase.rpc as any)('recover_streak', {
      p_user_id: userId,
    });

    if (error) {
      console.error('[SupabaseStreakRepository] Failed to recover streak:', error);
      throw error;
    }

    return data;
  }

  async forfeitStreak(userId: string): Promise<any> {
    const { data, error } = await (this.supabase.rpc as any)('forfeit_streak_recovery', {
      p_user_id: userId,
    });

    if (error) {
      console.error('[SupabaseStreakRepository] Failed to forfeit streak recovery:', error);
      throw error;
    }

    return data;
  }

  async getMomentum(userId: string): Promise<MomentumEntity | null> {
    return {
      userId,
      score: 50,
      tier: 'WARMING_UP',
      multiplier: 1.0,
    };
  }

  // eslint-disable-next-line unused-imports/no-unused-vars
  async saveMomentum(momentum: MomentumEntity): Promise<void> {}

  /**
   * Fetch all unique local YYYY-MM-DD dates where the user completed activities/missions.
   * Strictly reads from rewards_history (authoritative ledger for mission & task XP awards).
   * Does NOT read user_missions to avoid spurious timestamps from batch updates.
   */
  async getCompletedDates(userId: string): Promise<string[]> {
    try {
      const dateSet = new Set<string>();

      const { data: rewardsData, error: rewardsError } = await (this.supabase as any)
        .from('rewards_history')
        .select('daily_date, created_at, reward_type, source, xp')
        .eq('user_id', userId)
        .eq('reward_type', 'xp')
        .in('source', ['daily_challenge', 'mission', 'personal_task', 'daily_completion'])
        .order('created_at', { ascending: false });

      if (!rewardsError && Array.isArray(rewardsData)) {
        for (const row of rewardsData) {
          if (row.daily_date) {
            dateSet.add(row.daily_date);
          } else if (row.created_at) {
            const d = new Date(row.created_at);
            const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            dateSet.add(dateStr);
          }
        }
      }

      return Array.from(dateSet).sort();
    } catch (error) {
      console.error('[SupabaseStreakRepository] getCompletedDates error:', error);
      return [];
    }
  }
}
