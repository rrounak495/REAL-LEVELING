/**
 * src/features/achievement_engine/domain/services/IAchievementServices.ts
 */
export interface IAchievementService {
  /**
   * Evaluates achievements authoritatively via the backend.
   * `metricType` and `newValue` are kept for backward compatibility with calling code,
   * but the backend evaluates everything directly from the DB.
   */
  processEvent(userId: string, metricType?: string, newValue?: number): Promise<any[]>;

  /**
   * Unlocks an achievement manually (e.g., secret achievement via QR code).
   */
  unlockAchievement(userId: string, achievementId: string): Promise<any>;
}
