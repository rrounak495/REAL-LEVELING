/**
 * src/features/user_foundation/domain/repositories/IUserProfileRepository.ts
 *
 * Domain contract for user profile data operations.
 * The active profile logic lives in the dashboard store and profile feature.
 * This interface satisfies the Clean Architecture DI layer in RepositoryProvider.
 */
export interface UserProfile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  fitness_goal: string;
  fitness_experience: string;
  training_location: string;
  timezone: string | null;
  created_at: string;
  updated_at: string;
}

export interface IUserProfileRepository {
  getProfile(userId: string): Promise<UserProfile | null>;
  updateProfile(userId: string, updates: Partial<UserProfile>): Promise<void>;
}
