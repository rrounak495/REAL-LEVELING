import { type SupabaseClient } from '@supabase/supabase-js';
import { type Database } from '../../../../types/database.types';
import { type ExtendedDatabase } from '../../../../types/extended-database.types';
import { type IMissionRepository } from '../../domain/repositories/IMissionRepository';
import { type MissionEntity } from '../../domain/models/MissionEntity';
import { mapError } from '../../../../lib/errors';
import { type MissionCategory, type MissionStatus } from '../../domain/enums/MissionEnums';

export class SupabaseMissionRepository implements IMissionRepository {
  private readonly supabase: SupabaseClient<ExtendedDatabase>;

  constructor(client: SupabaseClient<Database>) {
    this.supabase = client as unknown as SupabaseClient<ExtendedDatabase>;
  }

  async getMissionById(missionId: string): Promise<MissionEntity | null> {
    try {
      const { data, error } = await this.supabase
        .from('user_missions')
        .select('*')
        .eq('id', missionId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      if (!data) return null;

      return {
        id: data.id,
        userId: data.user_id,
        category: (data.category as MissionCategory) || 'CUSTOM',
        type: 'CORE',
        difficulty: 'BEGINNER',
        title: data.title || data.description || 'Unknown',
        ...(data.description ? { description: data.description } : {}),
        targetValue: data.required_count || 1,
        targetUnit: 'rep',
        estimatedTimeMinutes: 0,
        xpReward: data.xp_reward || 0,
        status: data.is_completed ? 'COMPLETED' : 'IN_PROGRESS',
        completionMode: 'QUANTITY',
        isEditable: true,
        metadata: (data as any).metadata,
        createdAt: data.created_at,
        updatedAt: data.updated_at || data.created_at,
      };
    } catch (error) {
      throw mapError(error, 'Failed to fetch mission');
    }
  }

  async getActiveMissions(userId: string): Promise<MissionEntity[]> {
    try {
      let result = await this.supabase
        .from('user_missions')
        .select('*')
        .eq('user_id', userId)
        .eq('mission_type', 'system')
        .eq('is_completed', false)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (
        result.error &&
        (result.error.message?.includes('JWT issued at future') ||
          (result.error as any).code === 'PGRST303')
      ) {
        // Clock drift mitigation: wait 1 second and retry once with refreshed session
        await new Promise<void>((resolve) => setTimeout(() => resolve(), 1000));
        await this.supabase.auth.refreshSession().catch(() => {});
        result = await this.supabase
          .from('user_missions')
          .select('*')
          .eq('user_id', userId)
          .eq('mission_type', 'system')
          .eq('is_completed', false)
          .gt('expires_at', new Date().toISOString())
          .order('created_at', { ascending: false });
      }

      if (result.error) throw result.error;
      const data = result.data;

      const missionMap = new Map<string, MissionEntity>();
      for (const row of data || []) {
        const titleKey = row.title.trim().toLowerCase();
        if (!missionMap.has(titleKey)) {
          missionMap.set(titleKey, {
            id: row.id,
            userId: row.user_id,
            category: (row.category as MissionCategory) || 'CUSTOM',
            type: 'CORE',
            difficulty: 'BEGINNER',
            title: row.title,
            description: row.description || '',
            targetValue: row.required_count || 1,
            targetUnit: 'rep',
            estimatedTimeMinutes: 0,
            xpReward: row.xp_reward || 0,
            status: row.is_completed ? 'COMPLETED' : 'IN_PROGRESS',
            completionMode: 'QUANTITY',
            isEditable: true,
            metadata: (row as any).metadata,
            createdAt: row.created_at,
            updatedAt: row.updated_at || row.created_at,
          });
        }
      }

      const CATEGORY_ORDER: Record<string, number> = {
        FITNESS: 1,
        HYDRATION: 2,
        DEEP_WORK: 3,
        MINDFULNESS: 4,
      };

      return Array.from(missionMap.values()).sort((a, b) => {
        const orderA = CATEGORY_ORDER[a.category] ?? 99;
        const orderB = CATEGORY_ORDER[b.category] ?? 99;
        return orderA - orderB;
      });
    } catch (error) {
      throw mapError(error, 'Failed to fetch active missions');
    }
  }

  async getTodayMissions(userId: string): Promise<MissionEntity[]> {
    try {
      // 1. Authoritative Backend RPC: get_daily_challenge_missions
      // Enforces:
      // - Exactly 4 compulsory missions in strict category order
      // - Incomplete days never advance or drop completed missions
      // - Completed missions remain visible until midnight unlock
      // - Midnight unlock advances to Day N + 1 in user's profile timezone
      try {
        const { data: rpcData, error: rpcError } = await (this.supabase.rpc as any)(
          'get_daily_challenge_missions',
          { p_user_id: userId },
        );

        if (rpcError) {
          if (rpcError.code !== 'PGRST202') {
            console.warn(
              '[SupabaseMissionRepository] RPC get_daily_challenge_missions returned error:',
              rpcError,
            );
          }
        } else if (Array.isArray(rpcData) && rpcData.length > 0) {
          return rpcData.map((row: any) => ({
            id: row.id,
            userId: row.user_id,
            category: (row.category as MissionCategory) || 'CUSTOM',
            type: 'CORE',
            difficulty: 'BEGINNER',
            title: row.title,
            description: row.description || '',
            targetValue: row.required_count || 1,
            targetUnit: 'rep',
            estimatedTimeMinutes: 0,
            xpReward: row.xp_reward || 0,
            status: row.is_completed ? 'COMPLETED' : 'IN_PROGRESS',
            completionMode: 'QUANTITY',
            isEditable: true,
            metadata: row.metadata,
            createdAt: row.created_at,
            updatedAt: row.updated_at || row.created_at,
          }));
        }
      } catch (rpcErr) {
        console.warn(
          '[SupabaseMissionRepository] RPC get_daily_challenge_missions fallback:',
          rpcErr,
        );
      }

      // 2. Direct Table Fallback: Query active challenge state for current_day & current_cycle
      let currentDay: number | null = null;
      let currentCycle: number | null = null;

      try {
        const { data: stateData } = await this.supabase
          .from('user_challenge_state' as any)
          .select('current_day, current_cycle')
          .eq('user_id', userId)
          .maybeSingle();

        if (stateData) {
          currentDay = (stateData as any).current_day;
          currentCycle = (stateData as any).current_cycle;
        }
      } catch (err) {
        console.warn('[SupabaseMissionRepository] Failed to query user_challenge_state:', err);
      }

      let query = this.supabase
        .from('user_missions')
        .select('*')
        .eq('user_id', userId)
        .eq('mission_type', 'system')
        .gt('expires_at', new Date().toISOString());

      if (currentDay !== null && currentDay !== undefined) {
        query = query.filter('metadata->>day', 'eq', String(currentDay));
        if (currentCycle !== null && currentCycle !== undefined) {
          query = query.filter('metadata->>cycle', 'eq', String(currentCycle));
        }
      }

      let result = await query.order('created_at', { ascending: false });

      if (
        result.error &&
        (result.error.message?.includes('JWT issued at future') ||
          (result.error as any).code === 'PGRST303')
      ) {
        await new Promise<void>((resolve) => setTimeout(() => resolve(), 1000));
        await this.supabase.auth.refreshSession().catch(() => {});
        result = await query.order('created_at', { ascending: false });
      }

      if (result.error) throw result.error;
      const data = result.data;

      // Group and deduplicate system missions by category/title.
      // If multiple records exist, prioritize any completed mission, otherwise keep most recently created one.
      const missionMap = new Map<string, MissionEntity>();

      for (const row of data || []) {
        const catKey = (row.category || row.title || '').trim().toUpperCase();
        const existing = missionMap.get(catKey);

        const entity: MissionEntity = {
          id: row.id,
          userId: row.user_id,
          category: (row.category as MissionCategory) || 'CUSTOM',
          type: 'CORE',
          difficulty: 'BEGINNER',
          title: row.title,
          description: row.description || '',
          targetValue: row.required_count || 1,
          targetUnit: 'rep',
          estimatedTimeMinutes: 0,
          xpReward: row.xp_reward || 0,
          status: row.is_completed ? 'COMPLETED' : 'IN_PROGRESS',
          completionMode: 'QUANTITY',
          isEditable: true,
          metadata: (row as any).metadata,
          createdAt: row.created_at,
          updatedAt: row.updated_at || row.created_at,
        };

        if (!existing) {
          missionMap.set(catKey, entity);
        } else {
          // If existing is not completed but this one is completed, prefer the completed one
          if (existing.status !== 'COMPLETED' && entity.status === 'COMPLETED') {
            missionMap.set(catKey, entity);
          } else if (existing.status !== 'COMPLETED' && entity.status !== 'COMPLETED') {
            // Keep the one with newer created_at
            if (new Date(entity.createdAt).getTime() > new Date(existing.createdAt).getTime()) {
              missionMap.set(catKey, entity);
            }
          }
        }
      }

      return Array.from(missionMap.values());
    } catch (error) {
      throw mapError(error, 'Failed to fetch today missions');
    }
  }

  // eslint-disable-next-line unused-imports/no-unused-vars
  async getMissionsByCategory(userId: string, category: MissionCategory): Promise<MissionEntity[]> {
    return [];
  }

  // eslint-disable-next-line unused-imports/no-unused-vars
  async getMissionsByStatus(userId: string, status: MissionStatus): Promise<MissionEntity[]> {
    return [];
  }

  async saveMissions(missions: MissionEntity[]): Promise<void> {
    try {
      const payload = missions.map((m) => ({
        id: m.id,
        user_id: m.userId,
        category: m.category,
        title: m.title,
        description: m.description || null,
        difficulty: m.difficulty,
        mission_type: (m as any).missionType || (m as any).mission_type || 'system',
        required_count: m.targetValue,
        current_progress: (m as any).currentValue || 0,
        coin_reward: 0,
        xp_reward: m.xpReward,
        rarity: 'common',
        expires_at: new Date(Date.now() + 86400000).toISOString(),
        is_claimed: false,
        is_completed: m.status === 'COMPLETED',
        metadata: (m as any).metadata || {},
        created_at: m.createdAt,
      }));

      const { error } = await this.supabase.from('user_missions').upsert(payload as any);
      if (error) throw error;
    } catch (error) {
      throw mapError(error, 'Failed to save missions');
    }
  }

  async generateDailyMissionsRPC(userId: string, experienceLevel: string): Promise<void> {
    try {
      const { error } = await (this.supabase.rpc as any)('generate_daily_missions', {
        p_user_id: userId,
        p_experience_level: experienceLevel,
      });
      if (error) throw error;
    } catch (error) {
      throw mapError(error, 'Failed to generate daily missions');
    }
  }

  async updateMission(mission: MissionEntity): Promise<void> {
    if (mission.type === 'CORE' || mission.type === ('SYSTEM' as any)) {
      const { error } = await (this.supabase.rpc as any)('update_mission_metadata', {
        p_mission_id: mission.id,
        p_metadata: mission.metadata || {},
        p_current_progress:
          (mission as any).currentValue !== undefined ? (mission as any).currentValue : null,
      });
      if (error) {
        // If RPC is not available yet (e.g. migration not pushed), fallback to upsert
        console.warn('RPC update_mission_metadata failed, falling back to upsert:', error.message);
        await this.saveMissions([mission]);
      }
    } else {
      await this.saveMissions([mission]);
    }
  }

  async updateMissions(missions: MissionEntity[]): Promise<void> {
    await this.saveMissions(missions);
  }

  async completeMissionRPC(
    userId: string,
    missionId: string,
    proofType?: string,
    proofUrl?: string,
    proofText?: string,
  ): Promise<any> {
    try {
      const { data, error } = await (this.supabase.rpc as any)('complete_mission', {
        p_user_id: userId,
        p_mission_id: missionId,
        p_proof_type: proofType || null,
        p_proof_url: proofUrl || null,
        p_proof_text: proofText || null,
      });

      if (error) throw error;

      const res = data as any;
      if (!res?.success) {
        throw new Error(res?.error || 'Failed to complete mission via RPC');
      }
      return res;
    } catch (error) {
      throw mapError(error, 'Failed to complete mission via RPC');
    }
  }
}
