/**
 * src/core/di/RepositoryProvider.ts
 *
 * Centralized Dependency Injection for all Repositories across engines.
 * Ensures singletons and prevents direct Supabase usage in components.
 */

import { supabase } from '../../lib/supabase';

// Infrastructure Implementation Imports
import { SupabaseAuthRepository } from '../../features/user_foundation/infrastructure/repositories/SupabaseAuthRepository';
import { SupabaseMissionRepository } from '../../features/mission_engine/infrastructure/repositories/SupabaseMissionRepository';
import { SupabaseProfileRepository } from '../../features/user_foundation/infrastructure/repositories/SupabaseProfileRepository';
import { LocalGoalRepository } from '../../features/goal_engine/infrastructure/repositories/LocalGoalRepository';
import { SupabaseXpRepository } from '../../features/xp_engine/infrastructure/repositories/SupabaseXpRepository';
import { LocalLevelRepository } from '../../features/level_engine/infrastructure/repositories/LocalLevelRepository';
import { SupabaseStreakRepository } from '../../features/streak_engine/infrastructure/repositories/SupabaseStreakRepository';
import { SupabaseAchievementRepository } from '../../features/achievement_engine/infrastructure/repositories/SupabaseAchievementRepository';
import { SupabaseAiMemoryRepository } from '../../features/ai_engine/infrastructure/repositories/SupabaseAiMemoryRepository';
import { SupabasePremiumRepository } from '../../features/premium_engine/infrastructure/repositories/SupabasePremiumRepository';
import {
  RewardsHistoryRepository,
  type IRewardsHistoryRepository,
} from '../../db/repositories/supabase/RewardsHistoryRepository';
import { JourneyRepository } from '../../db/repositories/supabase/JourneyRepository';

// Domain Interface Imports
import { type IAuthRepository } from '../../features/user_foundation/domain/repositories/IAuthRepository';
import { type IUserProfileRepository } from '../../features/user_foundation/domain/repositories/IUserProfileRepository';
import { type IGoalRepository } from '../../features/goal_engine/domain/repositories/IGoalRepository';
import { type IMissionRepository } from '../../features/mission_engine/domain/repositories/IMissionRepository';
import { type IXpRepository } from '../../features/xp_engine/domain/repositories/IXpRepository';
import { type ILevelRepository } from '../../features/level_engine/domain/repositories/ILevelRepository';
import { type IStreakRepository } from '../../features/streak_engine/domain/repositories/IStreakRepository';
import { type IAchievementRepository } from '../../features/achievement_engine/domain/repositories/IAchievementRepository';
import { type IAiMemoryRepository } from '../../features/ai_engine/domain/repositories/IAiMemoryRepository';
import { type IPremiumRepository } from '../../features/premium_engine/domain/repositories/IPremiumRepository';

export interface Repositories {
  auth: IAuthRepository;
  profile: IUserProfileRepository;
  goal: IGoalRepository;
  mission: IMissionRepository;
  xp: IXpRepository;
  level: ILevelRepository;
  streak: IStreakRepository;
  achievement: IAchievementRepository;
  aiMemory: IAiMemoryRepository;
  premium: IPremiumRepository;
  rewardsHistory: IRewardsHistoryRepository;
  journey: JourneyRepository;
}

export const repositories: Repositories = {
  auth: new SupabaseAuthRepository(supabase),
  profile: new SupabaseProfileRepository(supabase),
  goal: new LocalGoalRepository(), // Leave local for now if not implemented
  mission: new SupabaseMissionRepository(supabase),
  xp: new SupabaseXpRepository(supabase),
  level: new LocalLevelRepository(),
  streak: new SupabaseStreakRepository(supabase),
  achievement: new SupabaseAchievementRepository(supabase),
  aiMemory: new SupabaseAiMemoryRepository(supabase),
  premium: new SupabasePremiumRepository(supabase),
  rewardsHistory: new RewardsHistoryRepository(supabase),
  journey: new JourneyRepository(supabase),
};
