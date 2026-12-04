/**
 * src/db/repositories/supabase/ActivityRepository.ts
 *
 * Repository for physical performance and daily activity tracking.
 * Manages daily step count, distance, active minutes, and workouts.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { type Result, DatabaseError } from '@/lib/errors';

export interface DailyActivityRecord {
  activityDate: string;
  steps: number;
  distanceKm: number;
  activeMinutes: number;
  workoutsCount: number;
  updatedAt: string;
}

export class ActivityRepository {
  constructor(private supabase: SupabaseClient<Database>) {}

  async getTodayActivity(
    userId: string,
    dateStr: string,
  ): Promise<Result<DailyActivityRecord | null>> {
    try {
      const { data, error } = await (this.supabase as any)
        .from('user_daily_activity')
        .select('*')
        .eq('user_id', userId)
        .eq('activity_date', dateStr)
        .maybeSingle();

      if (error) {
        return { success: false, error: new DatabaseError(error.message, error) };
      }

      if (!data) {
        return { success: true, data: null };
      }

      return {
        success: true,
        data: {
          activityDate: data.activity_date,
          steps: data.steps,
          distanceKm: Number(data.distance_km || 0),
          activeMinutes: data.active_minutes,
          workoutsCount: data.workouts_count,
          updatedAt: data.updated_at,
        },
      };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown error', e),
      };
    }
  }

  async syncActivity(
    userId: string,
    dateStr: string,
    steps: number,
    distanceKm: number,
    activeMinutes: number,
    workoutsCount: number = 0,
  ): Promise<Result<DailyActivityRecord>> {
    try {
      // 1. Attempt RPC first for atomic idempotent update with server validation
      const { data: rpcData, error: rpcError } = await (this.supabase as any).rpc(
        'sync_daily_activity',
        {
          p_user_id: userId,
          p_date: dateStr,
          p_steps: steps,
          p_distance_km: distanceKm,
          p_active_minutes: activeMinutes,
          p_workouts: workoutsCount,
        },
      );

      if (!rpcError && rpcData) {
        return {
          success: true,
          data: {
            activityDate: rpcData.activity_date,
            steps: rpcData.steps,
            distanceKm: Number(rpcData.distance_km || 0),
            activeMinutes: rpcData.active_minutes,
            workoutsCount: rpcData.workouts_count,
            updatedAt: rpcData.updated_at,
          },
        };
      }

      // 2. Direct upsert fallback if RPC is pending or not exposed
      // Reconcile with existing server row to ensure strict monotonicity
      const { data: existing } = await (this.supabase as any)
        .from('user_daily_activity')
        .select('*')
        .eq('user_id', userId)
        .eq('activity_date', dateStr)
        .maybeSingle();

      const mergedSteps = existing ? Math.max(existing.steps || 0, steps) : steps;
      const mergedDistance = existing
        ? Math.max(Number(existing.distance_km || 0), distanceKm)
        : distanceKm;
      const mergedActive = existing
        ? Math.max(existing.active_minutes || 0, activeMinutes)
        : activeMinutes;
      const mergedWorkouts = existing
        ? Math.max(existing.workouts_count || 0, workoutsCount)
        : workoutsCount;

      const { data, error } = await (this.supabase as any)
        .from('user_daily_activity')
        .upsert(
          {
            user_id: userId,
            activity_date: dateStr,
            steps: mergedSteps,
            distance_km: mergedDistance,
            active_minutes: mergedActive,
            workouts_count: mergedWorkouts,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,activity_date' },
        )
        .select('*')
        .single();

      if (error) {
        return { success: false, error: new DatabaseError(error.message, error) };
      }

      return {
        success: true,
        data: {
          activityDate: data.activity_date,
          steps: data.steps,
          distanceKm: Number(data.distance_km || 0),
          activeMinutes: data.active_minutes,
          workoutsCount: data.workouts_count,
          updatedAt: data.updated_at,
        },
      };
    } catch (e: unknown) {
      return {
        success: false,
        error: new DatabaseError(e instanceof Error ? e.message : 'Unknown error', e),
      };
    }
  }
}
