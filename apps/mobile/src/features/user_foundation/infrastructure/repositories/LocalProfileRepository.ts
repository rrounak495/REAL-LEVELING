/**
 * src/features/user_foundation/infrastructure/repositories/LocalProfileRepository.ts
 *
 * Lightweight local implementation of IUserProfileRepository.
 * Profile data is primarily managed by the dashboard store via Supabase direct queries.
 * This class satisfies the DI layer without duplicating that logic.
 */
import type {
  IUserProfileRepository,
  UserProfile,
} from '../../domain/repositories/IUserProfileRepository';

export class LocalProfileRepository implements IUserProfileRepository {
  async getProfile(_userId: string): Promise<UserProfile | null> {
    // Profile data is read directly via the dashboard store and Supabase queries.
    // This stub exists to satisfy the DI container interface contract.
    return null;
  }

  async updateProfile(_userId: string, _updates: Partial<UserProfile>): Promise<void> {
    // Profile updates go through the settings feature and Supabase directly.
    // This stub exists to satisfy the DI container interface contract.
  }
}
