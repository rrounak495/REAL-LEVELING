/**
 * src/db/repositories/supabase/MissionRepository.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { type Result, DatabaseError } from '@/lib/errors';

export type MissionRow = Database['public']['Tables']['user_missions']['Row'];
export type MissionInsert = Database['public']['Tables']['user_missions']['Insert'];
export type MissionUpdate = Database['public']['Tables']['user_missions']['Update'];

export interface IMissionRepository {
  getActiveMissions(userId: string): Promise<Result<MissionRow[]>>;
  upsertMissions(missions: MissionInsert[]): Promise<Result<MissionRow[]>>;
  completeMission(
    userId: string,
    missionId: string,
    proofType?: string,
    proofUrl?: string,
    proofText?: string,
  ): Promise<Result<{ success: boolean; error?: string }>>;
}

export class MissionRepository implements IMissionRepository {
  constructor(private supabase: SupabaseClient<Database>) {}

  async getActiveMissions(userId: string): Promise<Result<MissionRow[]>> {
    try {
      const { data, error } = await this.supabase
        .from('user_missions')
        .select('*')
        .eq('user_id', userId)
        .eq('mission_type', 'system')
        .order('created_at', { ascending: false });

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: data || [] };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown error', e),
      };
    }
  }

  async upsertMissions(missions: MissionInsert[]): Promise<Result<MissionRow[]>> {
    try {
      const { data, error } = await this.supabase.from('user_missions').upsert(missions).select();

      if (error) return { success: false, error: new DatabaseError(error.message, error) };
      return { success: true, data: data || [] };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown error', e),
      };
    }
  }

  async completeMission(
    userId: string,
    missionId: string,
    proofType?: string,
    proofUrl?: string,
    proofText?: string,
  ): Promise<Result<any>> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (this.supabase as any).rpc('complete_mission', {
        p_user_id: userId,
        p_mission_id: missionId,
        p_proof_type: proofType || null,
        p_proof_url: proofUrl || null,
        p_proof_text: proofText || null,
      });

      if (error) return { success: false, error: new DatabaseError(error.message, error) };

      const res = data as any;
      if (!res?.success) {
        return {
          success: false,
          error: new DatabaseError(res?.error || 'Failed to complete mission'),
        };
      }

      return { success: true, data: res };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown error', e),
      };
    }
  }
}
