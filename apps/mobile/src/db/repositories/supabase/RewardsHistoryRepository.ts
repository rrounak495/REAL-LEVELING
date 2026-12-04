/**
 * src/db/repositories/supabase/RewardsHistoryRepository.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { type Result, DatabaseError } from '@/lib/errors';

export type RewardHistoryInsert = Database['public']['Tables']['rewards_history']['Insert'];
export type RewardHistoryRow = Omit<
  Database['public']['Tables']['rewards_history']['Row'],
  'metadata'
> & {
  description?: string | null;
  daily_date?: string | null;
  metadata?: Record<string, any> | null;
};

export interface IRewardsHistoryRepository {
  logReward(entry: RewardHistoryInsert): Promise<Result<RewardHistoryRow>>;
  getHistory(userId: string, limit?: number): Promise<Result<RewardHistoryRow[]>>;
  getHistoryPaginated(
    userId: string,
    page: number,
    pageSize: number,
  ): Promise<Result<RewardHistoryRow[]>>;
  getTodayProgress(
    userId: string,
    startIso: string,
    endIso: string,
  ): Promise<Result<{ xp: number; count: number }>>;
}

export class RewardsHistoryRepository implements IRewardsHistoryRepository {
  constructor(private supabase: SupabaseClient<Database>) {}

  async logReward(entry: RewardHistoryInsert): Promise<Result<RewardHistoryRow>> {
    try {
      const { data, error } = await this.supabase
        .from('rewards_history')
        .insert(entry)
        .select()
        .single();

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: data as RewardHistoryRow };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown error', e),
      };
    }
  }

  async getHistory(userId: string, limit = 50): Promise<Result<RewardHistoryRow[]>> {
    try {
      const { data, error } = await this.supabase
        .from('rewards_history')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: (data || []) as RewardHistoryRow[] };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown error', e),
      };
    }
  }

  async getHistoryPaginated(
    userId: string,
    page: number,
    pageSize: number,
  ): Promise<Result<RewardHistoryRow[]>> {
    try {
      const from = page * pageSize;
      const to = from + pageSize - 1;

      const { data, error } = await this.supabase
        .from('rewards_history')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(from, to);

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: (data || []) as RewardHistoryRow[] };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown error', e),
      };
    }
  }

  async getTodayProgress(
    userId: string,
    startIso: string,
    endIso: string,
  ): Promise<Result<{ xp: number; count: number }>> {
    try {
      const { data, error } = await this.supabase
        .from('rewards_history')
        .select('xp')
        .eq('user_id', userId)
        .gte('created_at', startIso)
        .lte('created_at', endIso);

      if (error) return { success: false, error: new DatabaseError(error.message, error) };

      const totalXp = data?.reduce((sum, row) => sum + (row.xp || 0), 0) || 0;
      const count = data?.length || 0;

      return { success: true, data: { xp: totalXp, count } };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown error', e),
      };
    }
  }
}
