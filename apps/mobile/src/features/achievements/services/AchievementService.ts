/**
 * src/features/achievements/services/AchievementService.ts
 */
import { repositories } from '@/db/repositories';
import { usePopupStore } from '@/store/popup.store';

export class AchievementService {
  /**
   * Evaluates all global achievements against the current user stats/progression
   * and unlocks them if criteria are met. Only unlocks achievements not previously unlocked.
   */
  // eslint-disable-next-line unused-imports/no-unused-vars
  static async evaluateAchievements(userId: string, currentLevel: number, currentRank: string) {
    // The backend evaluate_achievements RPC completely ignores client metrics
    // and evaluates all requirements directly against user_stats and user_progression tables.
    // It is 100% authoritative and idempotent.
    const res = await repositories.achievements.evaluateAchievements(userId);

    if (res.success && res.data.length > 0) {
      for (const achievement of res.data) {
        // Enqueue Popup with authoritative XP: Level 10 = 50 XP, all others = 100 XP (0 Coins)
        const isLevel10 =
          (achievement.requirement_type === 'current_level' &&
            achievement.requirement_value === 10) ||
          achievement.name?.toLowerCase().includes('level 10');
        const xpAmount = isLevel10 ? 50 : 100;

        usePopupStore.getState().enqueue({
          type: 'achievement_unlock',
          title: 'Achievement Unlocked!',
          subtitle: achievement.name,
          amount: xpAmount,
        });
      }
    }

    return res.success ? res.data : [];
  }
}
