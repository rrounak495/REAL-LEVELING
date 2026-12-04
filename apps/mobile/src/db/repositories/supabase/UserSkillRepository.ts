/**
 * src/db/repositories/supabase/UserSkillRepository.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { IUserSkillRepository, UserSkill, UserSkillUpdate } from '../interfaces';
import { type Result, DatabaseError } from '@/lib/errors';

export class UserSkillRepository implements IUserSkillRepository {
  constructor(private supabase: SupabaseClient<Database>) {}

  async getUserSkills(userId: string): Promise<Result<UserSkill[]>> {
    try {
      const { data, error } = await this.supabase
        .from('user_skills')
        .select('*')
        .eq('user_id', userId)
        .order('started_at', { ascending: false });

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  async trackSkill(userId: string, skillId: string): Promise<Result<UserSkill>> {
    try {
      const { data, error } = await this.supabase
        .from('user_skills')
        .insert({ user_id: userId, skill_id: skillId })
        .select()
        .single();

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  async syncUserSkills(userId: string, skillIds: string[]): Promise<Result<UserSkill[]>> {
    try {
      if (!userId) {
        return { success: false, error: new DatabaseError('User ID is required to sync skills.') };
      }

      // Deduplicate skill IDs
      const uniqueSkillIds = Array.from(new Set(skillIds));

      // Strictly enforce maximum 5 skills at repository level
      if (uniqueSkillIds.length > 5) {
        return {
          success: false,
          error: new DatabaseError('Cannot select more than 5 skills.'),
        };
      }

      // 1. Fetch current user skills
      const { data: currentSkills, error: fetchError } = await this.supabase
        .from('user_skills')
        .select('*')
        .eq('user_id', userId);

      if (fetchError) {
        return { success: false, error: new DatabaseError(fetchError.message, fetchError) };
      }

      const existingSkillIds = new Set((currentSkills || []).map((s) => s.skill_id));
      const targetSkillIds = new Set(uniqueSkillIds);

      // 2. Identify skills to remove
      const skillsToRemove = (currentSkills || [])
        .filter((s) => !targetSkillIds.has(s.skill_id))
        .map((s) => s.skill_id);

      if (skillsToRemove.length > 0) {
        const { error: deleteError } = await this.supabase
          .from('user_skills')
          .delete()
          .eq('user_id', userId)
          .in('skill_id', skillsToRemove);

        if (deleteError) {
          return { success: false, error: new DatabaseError(deleteError.message, deleteError) };
        }
      }

      // 3. Identify skills to add
      const skillsToAdd = uniqueSkillIds.filter((id) => !existingSkillIds.has(id));

      if (skillsToAdd.length > 0) {
        const newRows = skillsToAdd.map((skillId) => ({
          user_id: userId,
          skill_id: skillId,
        }));

        const { error: insertError } = await this.supabase.from('user_skills').insert(newRows);

        if (insertError) {
          return { success: false, error: new DatabaseError(insertError.message, insertError) };
        }
      }

      // 4. Fetch and return current list
      const { data: finalSkills, error: refetchError } = await this.supabase
        .from('user_skills')
        .select('*')
        .eq('user_id', userId)
        .order('started_at', { ascending: false });

      if (refetchError) {
        return { success: false, error: new DatabaseError(refetchError.message, refetchError) };
      }

      return { success: true, data: finalSkills || [] };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }

  async updateSkillProgress(
    userId: string,
    skillId: string,
    updates: UserSkillUpdate,
  ): Promise<Result<UserSkill>> {
    try {
      const { data, error } = await this.supabase
        .from('user_skills')
        .update({ ...updates, last_activity_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('skill_id', skillId)
        .select()
        .single();

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown database error', e),
      };
    }
  }
}
