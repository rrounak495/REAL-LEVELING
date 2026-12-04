import { type SupabaseClient } from '@supabase/supabase-js';
import { type Database } from '../../../../types/database.types';
import { type ExtendedDatabase } from '../../../../types/extended-database.types';
import { type ILevelRepository } from '../../domain/repositories/ILevelRepository';
import { type LevelEntity, type LevelProgress } from '../../domain/models/LevelEntity';
import { mapError } from '../../../../lib/errors';

export class SupabaseLevelRepository implements ILevelRepository {
  private readonly supabase: SupabaseClient<ExtendedDatabase>;

  constructor(client: SupabaseClient<Database>) {
    this.supabase = client as unknown as SupabaseClient<ExtendedDatabase>;
  }

  async getLevelDefinition(levelNumber: number): Promise<LevelEntity | null> {
    try {
      const { data, error } = await this.supabase
        .from('progression_levels')
        .select('*')
        .eq('level', levelNumber)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      if (!data) return null;

      return {
        levelNumber: data.level,
        title: `Level ${data.level}`,
        xpRequired: (data as any).required_total_xp || (data as any).xp_required || 0,
        rewards: [],
        unlockRules: [],
      };
    } catch (error) {
      throw mapError(error, 'Failed to fetch level definition');
    }
  }

  async getAllLevelDefinitions(): Promise<LevelEntity[]> {
    try {
      const { data, error } = await this.supabase
        .from('progression_levels')
        .select('*')
        .order('level', { ascending: true });

      if (error) throw error;

      return (data || []).map((row) => ({
        levelNumber: row.level,
        title: `Level ${row.level}`,
        xpRequired: (row as any).required_total_xp || (row as any).xp_required || 0,
        rewards: [],
        unlockRules: [],
      }));
    } catch (error) {
      throw mapError(error, 'Failed to fetch all level definitions');
    }
  }

  async getUserProgress(userId: string): Promise<LevelProgress | null> {
    try {
      const { data, error } = await this.supabase
        .from('user_progression')
        .select('current_level, total_xp')
        .eq('id', userId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      if (!data) return null;

      const xpReq = Math.pow(data.current_level, 1.5) * 100;

      return {
        userId,
        currentLevel: data.current_level,
        currentXp: data.total_xp,
        totalLifetimeXp: data.total_xp,
        xpRequiredForNext: xpReq,
        isMaxLevel: false,
      };
    } catch (error) {
      throw mapError(error, 'Failed to fetch user progress');
    }
  }

  // eslint-disable-next-line unused-imports/no-unused-vars
  async saveUserProgress(progress: LevelProgress): Promise<void> {
    // Deprecated: Do not write XP from the client.
    // Use ProgressionService.grantXp() RPC instead for authoritative updates.
    console.warn('[SupabaseLevelRepository] saveUserProgress is deprecated and disabled.');
  }
}
