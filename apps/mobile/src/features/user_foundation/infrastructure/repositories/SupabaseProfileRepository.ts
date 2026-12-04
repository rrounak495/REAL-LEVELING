import { type SupabaseClient } from '@supabase/supabase-js';
import {
  type IUserProfileRepository,
  type UserProfile,
} from '../../domain/repositories/IUserProfileRepository';

export class SupabaseProfileRepository implements IUserProfileRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async getProfile(userId: string): Promise<UserProfile | null> {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data) return null;

    return {
      id: data.id,
      display_name: data.full_name || data.display_name || data.username,
      avatar_url: data.avatar_url,
      bio: data.bio || null,
      fitness_goal: data.fitness_goal || data.primary_goal_category || 'general',
      fitness_experience: data.fitness_experience || data.experience_level || 'BEGINNER',
      training_location: data.training_location || 'gym',
      timezone: data.timezone || null,
      created_at: data.created_at,
      updated_at: data.updated_at,
    };
  }

  async updateProfile(userId: string, updates: Partial<UserProfile>): Promise<void> {
    const dbUpdates: any = {};
    if (updates.display_name) dbUpdates.full_name = updates.display_name;
    if (updates.avatar_url) dbUpdates.avatar_url = updates.avatar_url;
    if (updates.bio !== undefined) dbUpdates.bio = updates.bio;
    if (updates.timezone) dbUpdates.timezone = updates.timezone;
    if (updates.fitness_experience) dbUpdates.fitness_experience = updates.fitness_experience;
    if (updates.fitness_goal) dbUpdates.fitness_goal = updates.fitness_goal;

    if (Object.keys(dbUpdates).length > 0) {
      await this.supabase.from('profiles').update(dbUpdates).eq('id', userId);
    }
  }
}
