/**
 * src/features/progression/services/ProgressionService.ts
 *
 * Orchestrates progression logic, state management, and offline-sync.
 */
import { XPEngine, type ProgressionState } from '../engines/XPEngine';
import { type Rank } from '../engines/RankEngine';
import { useProgressionStore } from '@/store/progression.store';
import { repositories } from '@/db/repositories';
import { useAuthStore } from '@/store/auth.store';

export class ProgressionService {
  /**
   * Grants XP to the user, updates local state, and syncs to Supabase.
   *
   * @param baseAmount The raw XP amount to grant.
   * @param multipliers Optional multipliers to apply (e.g., [1.2] for 20% bonus).
   * @returns The events that occurred (e.g., leveled up, ranked up).
   */
  static async grantXp(
    baseAmount: number,
    source: string,
    sourceId: string,
    occurrenceKey: string,
    rewardType: string = 'mission_claim',
    multipliers: number[] = [1],
  ) {
    const userId = useAuthStore.getState().user?.id;
    if (!userId) {
      console.warn('[ProgressionService] Cannot grant XP: No user logged in.');
      return null;
    }

    // 1. Calculate effective XP gained
    const totalMultiplier = multipliers.reduce((acc, curr) => acc * curr, 1);
    const effectiveXpGained = Math.floor(baseAmount * totalMultiplier);

    // 2. Optimistically calculate new state (optional, but good for UI responsiveness)
    const { totalXp, currentLevel } = useProgressionStore.getState();
    const currentState: ProgressionState = {
      totalXp: totalXp,
      level: currentLevel,
      rank: 'Unranked' as Rank, // Optimistic rank is irrelevant now, it's server-driven
    };
    const optimisticResult = XPEngine.addXp(currentState, effectiveXpGained, [1]); // Already multiplied

    useProgressionStore.setState((state) => {
      state.totalXp = optimisticResult.newState.totalXp;
      state.currentLevel = optimisticResult.newState.level;
    });

    // 3. Sync to remote database securely using the RPC
    try {
      const res = await repositories.progression.grantXpViaRpc(
        userId,
        effectiveXpGained,
        rewardType,
        source,
        sourceId,
        occurrenceKey,
      );

      // Fetch dynamic rank asynchronously in the background
      repositories.progression.getUserGlobalRank(userId).then((rankRes) => {
        if (rankRes.success && rankRes.data) {
          useProgressionStore.setState((state) => {
            state.currentRank = rankRes.data.tier;
            state.globalRank = rankRes.data.rank;
            state.globalPercentile = rankRes.data.percentile;
          });
        }
      });

      if (res.success && res.data) {
        // If already processed (idempotency check caught it), revert optimistic update
        if (
          res.data.reason === 'already_processed' ||
          (res.data as any).already_processed === true
        ) {
          useProgressionStore.setState((state) => {
            state.totalXp = (res.data as any).total_xp ?? (res.data as any).new_total_xp ?? totalXp;
            state.currentLevel = res.data.current_level;
          });
          return {
            leveledUp: false,
            levelsGained: 0,
            newLevel: res.data.current_level,
            alreadyProcessed: true,
          };
        }

        // Apply authoritative state from server
        const rData = res.data as any;
        useProgressionStore.setState((state) => {
          state.totalXp = rData.total_xp ?? rData.new_total_xp ?? totalXp;
          state.currentLevel = rData.current_level;
          if (rData.new_coins !== undefined) {
            state.coins = rData.new_coins;
          }
          if (rData.new_diamonds !== undefined) {
            state.diamonds = rData.new_diamonds;
          }
          if (rData.new_gems !== undefined) {
            state.gems = rData.new_gems;
          }
        });

        return {
          leveledUp: rData.leveled_up,
          levelsGained: rData.current_level - currentLevel, // approximate
          newLevel: rData.current_level,
          coinsFromLevelUps: rData.coins_from_level_ups ?? 0,
          diamondsFromRankUps: rData.diamonds_from_rank_ups ?? 0,
          unlockedRanks: rData.unlocked_ranks ?? [],
          alreadyProcessed: false,
        };
      } else {
        // Revert on error
        useProgressionStore.setState((state) => {
          state.totalXp = totalXp;
          state.currentLevel = currentLevel;
        });
        return {
          leveledUp: false,
          levelsGained: 0,
          newLevel: currentLevel,
          coinsFromLevelUps: 0,
          diamondsFromRankUps: 0,
          unlockedRanks: [],
          alreadyProcessed: false,
        };
      }
    } catch (e) {
      console.error('[ProgressionService] Failed to sync XP to remote database via RPC', e);
      // Revert on exception
      useProgressionStore.setState((state) => {
        state.totalXp = totalXp;
        state.currentLevel = currentLevel;
      });
      return {
        leveledUp: false,
        levelsGained: 0,
        newLevel: currentLevel,
        coinsFromLevelUps: 0,
        diamondsFromRankUps: 0,
        unlockedRanks: [],
        alreadyProcessed: false,
      };
    }
  }
}
