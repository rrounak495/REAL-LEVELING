import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import type { ExtendedDatabase } from '@/types/extended-database.types';
import { type Result, DatabaseError } from '@/lib/errors';

type UserSettings = Database['public']['Tables']['user_settings']['Row'];
type UserSettingsUpdate = Database['public']['Tables']['user_settings']['Update'];

type NotificationPreferences =
  ExtendedDatabase['public']['Tables']['notification_preferences']['Row'];
type NotificationPreferencesUpdate =
  ExtendedDatabase['public']['Tables']['notification_preferences']['Update'];

export interface ISettingsRepository {
  getUserSettings(userId: string): Promise<Result<UserSettings>>;
  updateUserSettings(userId: string, data: UserSettingsUpdate): Promise<Result<UserSettings>>;

  getNotificationPreferences(userId: string): Promise<Result<NotificationPreferences>>;
  updateNotificationPreferences(
    userId: string,
    data: NotificationPreferencesUpdate,
  ): Promise<Result<NotificationPreferences>>;
}

export class SettingsRepository implements ISettingsRepository {
  constructor(private supabase: SupabaseClient<Database>) {}

  async getUserSettings(userId: string): Promise<Result<UserSettings>> {
    try {
      const { data, error } = await this.supabase
        .from('user_settings')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        return { success: false, error: new DatabaseError(error.message, error) };
      }

      return { success: true, data };
    } catch (e) {
      return { success: false, error: new DatabaseError('Failed to fetch user settings', e) };
    }
  }

  async updateUserSettings(
    userId: string,
    data: UserSettingsUpdate,
  ): Promise<Result<UserSettings>> {
    try {
      const { data: updated, error } = await this.supabase
        .from('user_settings')
        .update(data)
        .eq('id', userId)
        .select()
        .single();

      if (error) {
        return { success: false, error: new DatabaseError(error.message, error) };
      }

      return { success: true, data: updated };
    } catch (e) {
      return { success: false, error: new DatabaseError('Failed to update user settings', e) };
    }
  }

  async getNotificationPreferences(userId: string): Promise<Result<NotificationPreferences>> {
    try {
      const { data, error } = await (this.supabase as SupabaseClient<ExtendedDatabase>)
        .from('notification_preferences')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          const { data: inserted, error: insertError } = await (this.supabase as any)
            .from('notification_preferences')
            .upsert({ user_id: userId })
            .select()
            .single();

          if (!insertError && inserted) {
            return { success: true, data: inserted };
          }
        }
        return { success: false, error: new DatabaseError(error.message, error) };
      }

      return { success: true, data };
    } catch (e) {
      return {
        success: false,
        error: new DatabaseError('Failed to fetch notification preferences', e),
      };
    }
  }

  async updateNotificationPreferences(
    userId: string,
    data: NotificationPreferencesUpdate,
  ): Promise<Result<NotificationPreferences>> {
    try {
      const { data: updated, error } = await (this.supabase as any)
        .from('notification_preferences')
        .upsert({ user_id: userId, ...data })
        .select()
        .single();

      if (error) {
        return { success: false, error: new DatabaseError(error.message, error) };
      }

      return { success: true, data: updated };
    } catch (e) {
      return {
        success: false,
        error: new DatabaseError('Failed to update notification preferences', e),
      };
    }
  }
}
