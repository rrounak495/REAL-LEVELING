import AsyncStorage from '@react-native-async-storage/async-storage';
import { type IDailyLifecycleService } from '../../domain/services/IDailyLifecycleService';
import { type IMissionRepository } from '../../domain/repositories/IMissionRepository';

export class DailyLifecycleService implements IDailyLifecycleService {
  constructor(private readonly missionRepo: IMissionRepository) {}

  private getTodayDateString(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  async processDailyReset(userId: string): Promise<boolean> {
    const storageKey = `@real_leveling_last_reset_${userId}`;

    try {
      const todayString = this.getTodayDateString();
      const lastResetStr = await AsyncStorage.getItem(storageKey);

      if (lastResetStr === todayString) {
        // Already reset today, skip
        console.log(
          `[DailyLifecycleEngine] Reset skipped for ${userId} (Already reset today: ${todayString})`,
        );
        return false;
      }

      console.log(
        `[DailyLifecycleEngine] Reset started for ${userId} (Last: ${lastResetStr}, Today: ${todayString})`,
      );

      // Trigger server-authoritative date reconciliation and mission generation
      const profile = await (this.missionRepo as any).getProfile?.(userId);
      const experienceLevel = profile?.fitness_experience || 'BEGINNER';
      await this.missionRepo.generateDailyMissionsRPC(userId, experienceLevel);

      await AsyncStorage.setItem(storageKey, todayString);
      console.log(`[DailyLifecycleEngine] Server daily reconciliation completed for ${userId}.`);

      return true;
    } catch (error: any) {
      if (
        error?.message?.includes('JWT issued at future') ||
        error?.code === 'PGRST303' ||
        error?.originalError?.code === 'PGRST303'
      ) {
        console.warn(
          `[DailyLifecycleEngine] Daily reset deferred for ${userId} due to temporary clock skew (JWT issued at future). Will retry on next sync.`,
        );
      } else {
        console.warn(`[DailyLifecycleEngine] Reset failed for ${userId}:`, error?.message || error);
      }
      return false;
    }
  }
}
