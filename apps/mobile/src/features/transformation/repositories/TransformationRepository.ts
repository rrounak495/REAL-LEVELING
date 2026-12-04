import { supabase } from '@/lib/supabase';

export type TransformationProfileRow = any;
export type BodyMeasurementRow = any;
export type ProgressPhotoRow = any;
export type StrengthRecordRow = any;
export type LifeHistoryStatsRow = any;

export class TransformationRepository {
  /**
   * Fetches the user's transformation profile.
   */
  static async getProfile(userId: string): Promise<TransformationProfileRow | null> {
    const { data, error } = await (supabase as any)
      .from('transformation_profiles')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error && error.code !== 'PGRST116') {
      console.error('Error fetching transformation profile:', error);
      return null;
    }
    return data;
  }

  /**
   * Upserts the user's transformation profile.
   */
  static async upsertProfile(profile: Partial<TransformationProfileRow> & { user_id: string }) {
    const { data, error } = await (supabase as any)
      .from('transformation_profiles')
      .upsert(profile)
      .select()
      .single();

    if (error) {
      console.error('Error upserting transformation profile:', error);
      throw error;
    }
    return data;
  }

  /**
   * Fetches body measurements.
   */
  static async getMeasurements(userId: string): Promise<BodyMeasurementRow[]> {
    const { data, error } = await (supabase as any)
      .from('body_measurements')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false });

    if (error) {
      console.error('Error fetching measurements:', error);
      return [];
    }
    return data || [];
  }

  /**
   * Adds a body measurement entry.
   */
  static async addMeasurement(measurement: any) {
    const { data, error } = await (supabase as any)
      .from('body_measurements')
      .insert(measurement)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Fetches strength / personal records from the canonical personal_records table.
   */
  static async getStrengthRecords(userId: string): Promise<StrengthRecordRow[]> {
    const { data, error } = await (supabase as any)
      .from('personal_records')
      .select('*')
      .eq('user_id', userId);

    if (error) {
      console.error('Error fetching personal records:', error);
      return [];
    }
    return (data || []).map((row: any) => ({
      id: row.id,
      user_id: row.user_id,
      exercise_key: row.activity_type,
      value: Number(row.record_value),
      unit: row.metadata?.unit || 'reps',
      date: row.metadata?.date || row.updated_at || row.created_at,
      is_pr: true,
    }));
  }

  /**
   * Adds or updates a personal record in the canonical personal_records table.
   */
  static async addStrengthRecord(record: any) {
    const exerciseKey = record.exercise_key || record.activity_type;
    const recordValue = Number(record.value ?? record.record_value ?? 0);
    const metadata = {
      unit: record.unit || 'reps',
      date: record.date || new Date().toISOString(),
      is_pr: record.is_pr ?? true,
    };

    const { data, error } = await (supabase as any)
      .from('personal_records')
      .upsert(
        {
          user_id: record.user_id,
          activity_type: exerciseKey,
          record_value: recordValue,
          metadata,
        },
        { onConflict: 'user_id,activity_type' },
      )
      .select()
      .single();

    if (error) {
      console.error('Error upserting personal record:', error);
      throw error;
    }
    return data;
  }

  /**
   * Fetches the user's life history stats.
   */
  static async getLifeHistory(userId: string): Promise<LifeHistoryStatsRow | null> {
    const { data, error } = await (supabase as any)
      .from('life_history_stats')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error && error.code !== 'PGRST116') {
      console.error('Error fetching life history:', error);
      return null;
    }
    return data;
  }
}
