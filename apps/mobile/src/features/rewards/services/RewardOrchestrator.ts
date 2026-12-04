/**
 * src/features/rewards/services/RewardOrchestrator.ts
 */

import { AchievementService } from '@/features/achievements/services/AchievementService';
import { usePopupStore } from '@/store/popup.store';
import { useProgressionStore } from '@/store/progression.store';
import { useRewardStore } from '@/store/reward.store';

export class RewardOrchestrator {
  /**
   * Called when a mission is successfully claimed by the user.
   * Processes all rewards, bonuses, stat updates, and popup queues sequentially.
   *
   * UX Rules:
   * 1. Task/Mission completion displays exactly ONE premium centered XP animation (+X XP).
   * 2. Large top "MISSION COMPLETE!" overlay is disabled for task completion.
   * 3. Level-up animation is triggered only when server confirms an actual level change.
   * 4. Task completion grants 0 coins; level-ups award +5 coins per level.
   * 5. Achievement unlocks still route to popupStore.
   */
  static async processMissionClaim(userId: string, missionResult: any) {
    const popupStore = usePopupStore.getState();
    const rewardStore = useRewardStore.getState();

    if (!missionResult || !missionResult.success) {
      console.warn('[RewardOrchestrator] Invalid mission result:', missionResult);
      return;
    }

    const isDuplicate =
      missionResult.duplicate ||
      missionResult.alreadyCompleted ||
      missionResult.already_completed ||
      missionResult.message === 'Already completed';

    if (isDuplicate) {
      console.log('[RewardOrchestrator] Mission already completed. Skipping reward presentation.');
      return;
    }

    const {
      base_xp_awarded,
      total_xp_gained,
      streak_bonus_xp,
      perfect_day_bonus_xp,
      leveled_up,
      current_level,
      new_level,
    } = missionResult;

    // 1. Present single, centered, non-intrusive XP reward animation
    const actualXpAwarded =
      (base_xp_awarded ?? total_xp_gained ?? missionResult.xp_granted ?? 0) +
      (streak_bonus_xp ?? 0) +
      (perfect_day_bonus_xp ?? 0);

    if (actualXpAwarded > 0) {
      rewardStore.enqueueReward({
        type: 'XP',
        title: 'Task Completed',
        priority: 10, // Higher priority so XP displays first before level up
        payload: { amount: actualXpAwarded },
      });
    }

    // 2. Compact Level-Up presentation (if genuine level change occurred)
    const effectiveNewLevel = new_level ?? current_level;
    if (leveled_up && effectiveNewLevel) {
      const oldLevel =
        missionResult.old_level ??
        (typeof effectiveNewLevel === 'number' ? effectiveNewLevel - 1 : 1);

      rewardStore.enqueueReward({
        type: 'LEVEL_UP',
        title: 'Level Up',
        priority: 5, // Plays sequentially after XP
        payload: {
          oldLevel,
          newLevel: effectiveNewLevel,
          overflowXp: missionResult.total_xp ?? 0,
        },
      });
    }

    // 2b. Process Newly Unlocked Rank Milestone Diamonds (+5 Diamonds per rank R1-R8)
    if (Array.isArray(missionResult.unlocked_ranks) && missionResult.unlocked_ranks.length > 0) {
      for (const rankUnlock of missionResult.unlocked_ranks) {
        const diamondsEarned = Number(rankUnlock?.diamonds_awarded ?? 0);
        if (diamondsEarned > 0) {
          popupStore.enqueue({
            type: 'rank_up',
            title: 'Rank Milestone Unlocked!',
            subtitle: `${rankUnlock.rank_code} ${rankUnlock.rank_name} • +${diamondsEarned} Diamonds 💎`,
            amount: diamondsEarned,
          });
        }
      }
    }

    // 3. Process Achievement Unlocks (Authoritative from complete_mission RPC or fallback evaluation)
    const progState = useProgressionStore.getState();
    if (Array.isArray(missionResult.unlocked_achievements)) {
      for (const ach of missionResult.unlocked_achievements) {
        const isLevel10 =
          ((ach as any).requirement_type === 'current_level' &&
            (ach as any).requirement_value === 10) ||
          (ach as any).name?.toLowerCase().includes('level 10');
        const authoritativeXp = isLevel10 ? 50 : (ach as any).xp_reward || 100;

        popupStore.enqueue({
          type: 'achievement_unlock',
          title: 'Achievement Unlocked!',
          subtitle: (ach as any).name,
          amount: authoritativeXp,
        });

        // Achievements strictly NEVER award Coins or Gems

        if ((ach as any).title_item_id || (ach as any).item_reward_id) {
          popupStore.enqueue({ type: 'item_unlock', title: 'Title Unlocked', amount: 1 });
        }
      }
    } else {
      // AchievementService.evaluateAchievements evaluates and enqueues 'achievement_unlock' popups directly
      await AchievementService.evaluateAchievements(
        userId,
        effectiveNewLevel || progState.currentLevel,
        progState.currentRank,
      );
    }

    // 4. Synchronize progression state immediately from server authoritative numbers
    if (
      missionResult.total_xp !== undefined ||
      missionResult.current_coins !== undefined ||
      missionResult.current_diamonds !== undefined
    ) {
      useProgressionStore.setState({
        ...(typeof missionResult.total_xp === 'number' && { totalXp: missionResult.total_xp }),
        ...(typeof effectiveNewLevel === 'number' && { currentLevel: effectiveNewLevel }),
        ...(typeof missionResult.current_coins === 'number' && {
          coins: missionResult.current_coins,
        }),
        ...(typeof missionResult.current_gems === 'number' && { gems: missionResult.current_gems }),
        ...(typeof missionResult.current_diamonds === 'number' && {
          diamonds: missionResult.current_diamonds,
        }),
      });
    }

    // Background refresh for remote consistency (force bypasses stale pre-claim in-flight fetch)
    await progState
      .fetchFromRemote(userId, true)
      .catch((e) => console.warn('[RewardOrchestrator] fetchFromRemote error:', e));
  }
}
