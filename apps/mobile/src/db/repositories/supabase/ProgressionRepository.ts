/**
 * src/db/repositories/supabase/ProgressionRepository.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { type Result, DatabaseError, AppError } from '@/lib/errors';
import { RankEngine, type RankTier } from '@/features/progression/engines/RankEngine';

export interface LeaderboardUser {
  userId: string;
  rank: number;
  username: string;
  avatarUrl: string | null;
  level: number;
  totalXp: number;
  rankInfo: RankTier;
  rankCode?: string;
  rankName?: string;
}

interface GlobalLeaderboardRow {
  user_id: string;
  username: string | null;
  avatar_url: string | null;
  total_xp: number | null;
  current_level: number | null;
  position: number | string | null;
  rank_code?: string | null;
  rank_name?: string | null;
}

export type RankMilestoneRewardStatus = 'locked' | 'unlocked' | 'claimed';

export interface RankMilestoneRewardItem {
  rank_code: string;
  rank_name: string;
  min_level: number;
  max_level: number | null;
  diamond_reward: number;
  status: RankMilestoneRewardStatus;
  claimed_at: string | null;
  transaction_id: string | null;
}

export interface RankMilestoneRewardsSummary {
  user_id: string;
  current_level: number;
  current_diamonds: number;
  current_coins: number;
  total_rank_diamonds_earned: number;
  max_rank_diamonds: number;
  ranks: RankMilestoneRewardItem[];
}

export type UserProgressionRow = Database['public']['Tables']['user_progression']['Row'];
export type UserProgressionInsert = Database['public']['Tables']['user_progression']['Insert'];
export type UserProgressionUpdate = Database['public']['Tables']['user_progression']['Update'];

export interface IProgressionRepository {
  getProgression(userId: string): Promise<Result<UserProgressionRow>>;
  initializeProgression(userId: string): Promise<Result<UserProgressionRow>>;
  updateProgression(
    userId: string,
    updates: Omit<UserProgressionUpdate, 'id' | 'created_at' | 'updated_at'>,
  ): Promise<Result<UserProgressionRow>>;
  grantXpViaRpc(
    userId: string,
    amount: number,
    rewardType: string,
    source: string,
    sourceId: string,
    occurrenceKey: string,
  ): Promise<
    Result<{
      total_xp: number;
      current_level: number;
      leveled_up: boolean;
      coins_from_level_ups?: number;
      diamonds_from_rank_ups?: number;
      unlocked_ranks?: {
        rank_code: string;
        rank_name: string;
        level: number;
        diamonds_awarded: number;
      }[];
      new_coins?: number;
      new_diamonds?: number;
      new_gems?: number;
      reason?: string;
    }>
  >;
  spendCurrency(
    userId: string,
    currency: 'COINS' | 'DIAMONDS',
    amount: number,
    reason: string,
    referenceId?: string,
  ): Promise<
    Result<{
      success: boolean;
      spent_amount: number;
      currency: string;
      new_balance: number;
      new_coins: number;
      new_diamonds: number;
    }>
  >;
  claimRankReward(
    userId: string,
    rankCode: string,
  ): Promise<
    Result<{
      success: boolean;
      already_claimed?: boolean;
      diamonds_awarded?: number;
      coins_awarded?: number;
      rank_code?: string;
      rank_name?: string;
      new_diamonds?: number;
      current_diamonds?: number;
      reason?: string;
    }>
  >;
  getRankMilestoneRewards(userId: string): Promise<Result<RankMilestoneRewardsSummary>>;
  getUserGlobalRank(userId: string): Promise<
    Result<{
      rank: number;
      percentile: number;
      tier: string;
    }>
  >;
  getGlobalLeaderboard(limit?: number, searchQuery?: string): Promise<Result<LeaderboardUser[]>>;
  searchHunters(
    query: string,
    limit?: number,
    currentUserId?: string,
  ): Promise<Result<LeaderboardUser[]>>;
  getFriendsLeaderboard(
    userId: string,
    limit?: number,
    searchQuery?: string,
  ): Promise<Result<LeaderboardUser[]>>;
  getUserLeaderboardPosition(userId: string): Promise<Result<LeaderboardUser | null>>;
}

export class ProgressionRepository implements IProgressionRepository {
  constructor(private supabase: SupabaseClient<Database>) {}

  /**
   * Fetches the user's progression row.
   */
  async getProgression(userId: string): Promise<Result<UserProgressionRow>> {
    try {
      const { data, error } = await this.supabase
        .from('user_progression')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // We'll return a specific error or null-equivalent so callers can handle it
          return {
            success: false,
            error: new AppError(
              `Progression not found for user: ${userId}`,
              'PROGRESSION_NOT_FOUND',
            ),
          };
        }
        return { success: false, error: new DatabaseError(error.message, error) };
      }
      return { success: true, data };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  /**
   * Initializes a new progression row for the user.
   */
  async initializeProgression(userId: string): Promise<Result<UserProgressionRow>> {
    try {
      const { data, error } = await this.supabase
        .from('user_progression')
        .insert([{ id: userId }])
        .select()
        .single();

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  /**
   * Updates the user's progression (XP, Level, Rank, Coins, Gems).
   */
  async updateProgression(
    userId: string,
    updates: Omit<UserProgressionUpdate, 'id' | 'created_at' | 'updated_at'>,
  ): Promise<Result<UserProgressionRow>> {
    try {
      const { data, error } = await this.supabase
        .from('user_progression')
        .update(updates)
        .eq('id', userId)
        .select()
        .single();

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  /**
   * Authoritatively grants XP via the secure backend RPC.
   * Enforces idempotency via the (source, sourceId) pair.
   */
  async grantXpViaRpc(
    userId: string,
    amount: number,
    rewardType: string,
    source: string,
    sourceId: string,
    occurrenceKey: string,
  ): Promise<
    Result<{
      total_xp: number;
      current_level: number;
      leveled_up: boolean;
      coins_from_level_ups?: number;
      diamonds_from_rank_ups?: number;
      unlocked_ranks?: {
        rank_code: string;
        rank_name: string;
        level: number;
        diamonds_awarded: number;
      }[];
      new_coins?: number;
      new_diamonds?: number;
      new_gems?: number;
      reason?: string;
    }>
  > {
    try {
      const { data, error } = await this.supabase.rpc('grant_xp' as any, {
        p_user_id: userId,
        p_amount: amount,
        p_reward_type: rewardType,
        p_source: source,
        p_source_id: sourceId,
        p_occurrence_key: occurrenceKey,
      });

      if (error) return { success: false, error: new DatabaseError(error.message, error) };

      // `data` should contain the JSONB response from the RPC
      const resultData = data as any;
      if (resultData && resultData.success === false) {
        // e.g. already_processed
        return {
          success: true,
          data: {
            total_xp: resultData.total_xp,
            current_level: resultData.current_level,
            leveled_up: false,
            reason: resultData.reason,
          },
        };
      }

      return { success: true, data: resultData };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  /**
   * Authoritatively spends currency via secure backend RPC.
   * Debits the balance and inserts an immutable transaction into currency_ledger.
   * Guarantees lifetime XP, level, and rank remain unmodified.
   */
  async spendCurrency(
    userId: string,
    currency: 'COINS' | 'DIAMONDS',
    amount: number,
    reason: string,
    referenceId?: string,
  ): Promise<
    Result<{
      success: boolean;
      spent_amount: number;
      currency: string;
      new_balance: number;
      new_coins: number;
      new_diamonds: number;
    }>
  > {
    try {
      const { data, error } = await this.supabase.rpc('spend_currency' as any, {
        p_user_id: userId,
        p_currency: currency,
        p_amount: amount,
        p_reason: reason,
        p_reference_id: referenceId ?? null,
      });

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: data as any };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  /**
   * Explicitly claims diamond reward for an unlocked rank (e.g. R1 Starter or manual claim).
   */
  async claimRankReward(
    userId: string,
    rankCode: string,
  ): Promise<
    Result<{
      success: boolean;
      already_claimed?: boolean;
      diamonds_awarded?: number;
      coins_awarded?: number;
      rank_code?: string;
      rank_name?: string;
      new_diamonds?: number;
      current_diamonds?: number;
      reason?: string;
    }>
  > {
    try {
      const { data, error } = await this.supabase.rpc('claim_rank_reward' as any, {
        p_user_id: userId,
        p_rank_code: rankCode,
      });

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: data as any };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  /**
   * Read-only fetch of authoritative Rank Milestone Diamond reward statuses (R1-R8).
   */
  async getRankMilestoneRewards(userId: string): Promise<Result<RankMilestoneRewardsSummary>> {
    try {
      const { data, error } = await this.supabase.rpc('get_rank_milestone_rewards' as any, {
        p_user_id: userId,
      });

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: data as RankMilestoneRewardsSummary };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  /**
   * Fetches the user's dynamic global rank and tier.
   */
  async getUserGlobalRank(userId: string): Promise<
    Result<{
      rank: number;
      percentile: number;
      tier: string;
      rank_code?: string;
      rank_name?: string;
      level?: number;
    }>
  > {
    try {
      const { data, error } = await this.supabase.rpc('get_user_global_rank' as any, {
        p_user_id: userId,
      });

      if (error) return { success: false, error: new DatabaseError(error.message, error) };

      return { success: true, data: data as any };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  /**
   * Fetches the global leaderboard from the authoritative view.
   */
  async getGlobalLeaderboard(limit = 50, searchQuery?: string): Promise<Result<LeaderboardUser[]>> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let query: any = (this.supabase as any)
        .from('global_leaderboard')
        .select(
          'user_id, username, avatar_url, total_xp, current_level, position, rank_code, rank_name',
        );

      if (searchQuery && searchQuery.trim() !== '') {
        query = query.ilike('username', `%${searchQuery.trim()}%`);
      }

      query = query.order('position', { ascending: true }).limit(limit);

      const { data, error } = await query;
      if (error) return { success: false, error: new DatabaseError(error.message, error) };

      const rows = (data || []) as GlobalLeaderboardRow[];
      const formatted: LeaderboardUser[] = rows.map((d) => {
        const rankTier = d.rank_code
          ? RankEngine.getRankByCode(d.rank_code)
          : RankEngine.getRankByLevel(d.current_level ?? 1);
        return {
          userId: d.user_id,
          rank: Number(d.position),
          username: d.username || 'Leveler',
          avatarUrl: d.avatar_url || null,
          level: d.current_level ?? 1,
          totalXp: d.total_xp ?? 0,
          rankInfo: rankTier,
          rankCode: d.rank_code || rankTier.code,
          rankName: d.rank_name || rankTier.name,
        };
      });

      return { success: true, data: formatted };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  /**
   * Searches levelers by username using the global_leaderboard view.
   * If currentUserId is provided, filters out levelers who hid their profile from friends.
   */
  async searchHunters(
    searchQuery: string,
    limit = 10,
    currentUserId?: string,
  ): Promise<Result<LeaderboardUser[]>> {
    if (!searchQuery || searchQuery.trim().length === 0) {
      return { success: true, data: [] };
    }
    const res = await this.getGlobalLeaderboard(limit, searchQuery.trim());
    if (!res.success || !res.data || res.data.length === 0 || !currentUserId) {
      return res;
    }

    try {
      const candidateIds = res.data.map((u) => u.userId);
      const { data: privateProfiles } = await (this.supabase as any)
        .from('profiles')
        .select('id')
        .in('id', candidateIds)
        .eq('hide_profile_from_friends', true);

      if (!privateProfiles || privateProfiles.length === 0) {
        return res;
      }

      const privateIds = privateProfiles.map((p: any) => p.id);
      const { data: friendships } = await (this.supabase as any)
        .from('friendships')
        .select('user_id, friend_id')
        .or(
          `and(user_id.eq.${currentUserId},friend_id.in.(${privateIds.join(',')})),and(friend_id.eq.${currentUserId},user_id.in.(${privateIds.join(',')}))`,
        )
        .eq('status', 'accepted');

      if (!friendships || friendships.length === 0) {
        return res;
      }

      const hiddenFriendIds = new Set<string>();
      friendships.forEach((f: { user_id: string; friend_id: string }) => {
        if (f.user_id === currentUserId) hiddenFriendIds.add(f.friend_id);
        else hiddenFriendIds.add(f.user_id);
      });

      const filtered = res.data.filter((u) => !hiddenFriendIds.has(u.userId));
      return { success: true, data: filtered };
    } catch {
      return res;
    }
  }

  /**
   * Fetches the specific user's position and data from the authoritative global leaderboard view.
   */
  async getUserLeaderboardPosition(userId: string): Promise<Result<LeaderboardUser | null>> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (this.supabase as any)
        .from('global_leaderboard')
        .select(
          'user_id, username, avatar_url, total_xp, current_level, position, rank_code, rank_name',
        )
        .eq('user_id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return { success: true, data: null };
        }
        return { success: false, error: new DatabaseError(error.message, error) };
      }

      const row = data as GlobalLeaderboardRow;
      const rankTier = row.rank_code
        ? RankEngine.getRankByCode(row.rank_code)
        : RankEngine.getRankByLevel(row.current_level ?? 1);
      const formatted: LeaderboardUser = {
        userId: row.user_id,
        rank: Number(row.position),
        username: row.username || 'Leveler',
        avatarUrl: row.avatar_url || null,
        level: row.current_level ?? 1,
        totalXp: row.total_xp ?? 0,
        rankInfo: rankTier,
        rankCode: row.rank_code || rankTier.code,
        rankName: row.rank_name || rankTier.name,
      };

      return { success: true, data: formatted };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  /**
   * Fetches the friends leaderboard from the authoritative view.
   * Excludes friends who have enabled 'hide_profile_from_friends'.
   */
  async getFriendsLeaderboard(
    userId: string,
    limit = 50,
    searchQuery?: string,
  ): Promise<Result<LeaderboardUser[]>> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: friendships, error: friendError } = await (this.supabase as any)
        .from('friendships')
        .select('user_id, friend_id')
        .or(`user_id.eq.${userId},friend_id.eq.${userId}`)
        .eq('status', 'accepted');

      if (friendError) {
        return { success: false, error: new DatabaseError(friendError.message, friendError) };
      }

      const friendIds = new Set<string>();
      (friendships || []).forEach((f: { user_id: string; friend_id: string }) => {
        if (f.user_id === userId && f.friend_id !== userId) friendIds.add(f.friend_id);
        else if (f.friend_id === userId && f.user_id !== userId) friendIds.add(f.user_id);
      });

      const idList = Array.from(friendIds);
      if (idList.length === 0) {
        return { success: true, data: [] };
      }

      // Filter out friends who enabled 'hide_profile_from_friends'
      let visibleIdList = idList;
      try {
        const { data: privateProfiles } = await (this.supabase as any)
          .from('profiles')
          .select('id')
          .in('id', idList)
          .eq('hide_profile_from_friends', true);

        if (privateProfiles && privateProfiles.length > 0) {
          const privateIds = new Set<string>(privateProfiles.map((p: any) => p.id));
          visibleIdList = idList.filter((id) => !privateIds.has(id));
        }
      } catch {
        // Fallback to idList on transient error
      }

      if (visibleIdList.length === 0) {
        return { success: true, data: [] };
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let query: any = (this.supabase as any)
        .from('global_leaderboard')
        .select(
          'user_id, username, avatar_url, total_xp, current_level, position, rank_code, rank_name',
        )
        .in('user_id', visibleIdList);

      if (searchQuery && searchQuery.trim() !== '') {
        query = query.ilike('username', `%${searchQuery.trim()}%`);
      }

      query = query.order('total_xp', { ascending: false }).limit(limit);

      const { data, error } = await query;
      if (error) return { success: false, error: new DatabaseError(error.message, error) };

      const rows = (data || []) as GlobalLeaderboardRow[];
      const formatted: LeaderboardUser[] = rows.map((d, idx) => {
        const rankTier = d.rank_code
          ? RankEngine.getRankByCode(d.rank_code)
          : RankEngine.getRankByLevel(d.current_level ?? 1);
        return {
          userId: d.user_id,
          rank: idx + 1,
          username: d.username || 'Leveler',
          avatarUrl: d.avatar_url || null,
          level: d.current_level ?? 1,
          totalXp: d.total_xp ?? 0,
          rankInfo: rankTier,
          rankCode: d.rank_code || rankTier.code,
          rankName: d.rank_name || rankTier.name,
        };
      });

      return { success: true, data: formatted };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }
}
