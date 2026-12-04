import { type IAchievementService } from '../../domain/services/IAchievementServices';
import { type IAchievementRepository } from '../../domain/repositories/IAchievementRepository';
import { AppError } from '../../../../lib/errors';

export class AchievementService implements IAchievementService {
  constructor(private readonly achievementRepo: IAchievementRepository) {}

  // eslint-disable-next-line unused-imports/no-unused-vars
  async processEvent(userId: string, metricType?: string, newValue?: number): Promise<any[]> {
    // The backend evaluate_achievements RPC completely ignores client metrics
    // and evaluates all requirements directly against user_stats and user_progression tables.
    // This provides 100% authoritative idempotency.
    return await this.achievementRepo.evaluateAchievements(userId);
  }

  // eslint-disable-next-line unused-imports/no-unused-vars
  async unlockAchievement(userId: string, achievementId: string): Promise<any> {
    throw new AppError(
      'Direct client unlock is no longer supported for security reasons. Unlocks must happen via authoritative backend evaluation.',
      'UNAUTHORIZED',
    );
  }
}
