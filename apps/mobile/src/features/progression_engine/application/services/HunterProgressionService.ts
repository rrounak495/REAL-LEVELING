import {
  type IHunterProgressionService,
  type ProgressionResult,
} from '../../domain/services/IHunterProgressionService';
import { type ILevelRepository } from '../../../level_engine/domain/repositories/ILevelRepository';

export class HunterProgressionService implements IHunterProgressionService {
  constructor(private readonly levelRepo: ILevelRepository) {}

  private getTodayDateString(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private calculateXpRequired(level: number): number {
    // Infinite scaling formula: BASE * (1.2 ^ (level - 1))
    // e.g., L1->L2 = 1000, L2->L3 = 1200, L3->L4 = 1440...
    const base = 1000;
    return Math.floor(base * Math.pow(1.2, level - 1));
  }

  async processMissionCompletion(
    userId: string,
    missionId: string,
    xpReward: number,
  ): Promise<ProgressionResult> {
    const today = this.getTodayDateString();

    // Import here to avoid circular dependencies if any
    const { ProgressionService } = require('../../../progression/services/ProgressionService');

    const result = await ProgressionService.grantXp(
      xpReward,
      'mission',
      missionId,
      today, // occurrence key
      'mission_claim',
    );

    // Fetch the new authoritative progress to return to caller
    const progress = await this.levelRepo.getUserProgress(userId);

    return {
      leveledUp: result?.leveledUp || false,
      levelsGained: result?.levelsGained || 0,
      oldLevel: progress?.currentLevel ? progress.currentLevel - (result?.levelsGained || 0) : 1,
      newLevel: progress?.currentLevel || 1,
      currentXp: progress?.currentXp || 0,
      lifetimeXp: progress?.totalLifetimeXp || 0,
      xpRequiredForNext: progress?.xpRequiredForNext || 1000,
      duplicate: result?.alreadyProcessed || false,
    };
  }
}
