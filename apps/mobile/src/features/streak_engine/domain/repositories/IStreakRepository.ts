import { type StreakEntity } from '../models/StreakEntity';
import { type MomentumEntity } from '../models/MomentumEntity';

/**
 * src/features/streak_engine/domain/repositories/IStreakRepository.ts
 */
export interface IStreakRepository {
  getStreak(userId: string, prefetchedCompletedDates?: string[]): Promise<any | null>;
  saveStreak(streak: StreakEntity): Promise<void>;

  recordActivity(userId: string): Promise<any>;
  recoverStreak(userId: string): Promise<any>;
  forfeitStreak(userId: string): Promise<any>;

  getMomentum(userId: string): Promise<MomentumEntity | null>;
  saveMomentum(momentum: MomentumEntity): Promise<void>;

  /** Fetch all unique local YYYY-MM-DD dates where the user completed activities/missions */
  getCompletedDates(userId: string): Promise<string[]>;
}
