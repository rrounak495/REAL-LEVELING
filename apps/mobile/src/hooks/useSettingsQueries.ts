import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { repositories } from '@/db/repositories';
import { useAuthStore } from '@/store/auth.store';
import { useSettingsStore } from '@/store/settings.store';
import type { ExtendedDatabase } from '@/types/extended-database.types';

type UserSettingsUpdate = ExtendedDatabase['public']['Tables']['user_settings']['Update'];
type NotificationPreferencesUpdate =
  ExtendedDatabase['public']['Tables']['notification_preferences']['Update'];

export function useSettingsQueries() {
  const queryClient = useQueryClient();
  const session = useAuthStore((state) => state.session);
  const userId = session?.user.id;

  const userSettingsKey = ['settings', 'user', userId];
  const notificationPrefsKey = ['settings', 'notifications', userId];

  // Queries
  const userSettingsQuery = useQuery({
    queryKey: userSettingsKey,
    queryFn: async () => {
      if (!userId) throw new Error('No user session');
      const result = await repositories.settings.getUserSettings(userId);
      if (!result.success) throw result.error;
      if (result.data?.theme_preference) {
        const themeVal = result.data.theme_preference as 'system' | 'light' | 'dark';
        if (['system', 'light', 'dark'].includes(themeVal)) {
          useSettingsStore.getState().setTheme(themeVal);
        }
      }
      return result.data;
    },
    enabled: !!userId,
  });

  const notificationPrefsQuery = useQuery({
    queryKey: notificationPrefsKey,
    queryFn: async () => {
      if (!userId) throw new Error('No user session');
      const result = await repositories.settings.getNotificationPreferences(userId);
      if (!result.success) throw result.error;
      return result.data;
    },
    enabled: !!userId,
  });

  // Mutations
  const updateUserSettingsMutation = useMutation({
    mutationFn: async (data: UserSettingsUpdate) => {
      if (!userId) throw new Error('No user session');
      const result = await repositories.settings.updateUserSettings(userId, data);
      if (!result.success) throw result.error;
      return result.data;
    },
    onMutate: async (newSettings) => {
      await queryClient.cancelQueries({ queryKey: userSettingsKey });
      const previousSettings = queryClient.getQueryData(userSettingsKey);

      // Optimistically update
      if (previousSettings) {
        queryClient.setQueryData(userSettingsKey, {
          ...previousSettings,
          ...newSettings,
        });
      }

      return { previousSettings };
    },
    onError: (err, newSettings, context) => {
      if (context?.previousSettings) {
        queryClient.setQueryData(userSettingsKey, context.previousSettings);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: userSettingsKey });
    },
  });

  const updateNotificationPrefsMutation = useMutation({
    mutationFn: async (data: NotificationPreferencesUpdate) => {
      if (!userId) throw new Error('No user session');
      const result = await repositories.settings.updateNotificationPreferences(userId, data);
      if (!result.success) throw result.error;
      return result.data;
    },
    onMutate: async (newPrefs) => {
      await queryClient.cancelQueries({ queryKey: notificationPrefsKey });
      const previousPrefs = queryClient.getQueryData(notificationPrefsKey);

      if (previousPrefs) {
        queryClient.setQueryData(notificationPrefsKey, {
          ...previousPrefs,
          ...newPrefs,
        });
      }

      return { previousPrefs };
    },
    onError: (err, newPrefs, context) => {
      if (context?.previousPrefs) {
        queryClient.setQueryData(notificationPrefsKey, context.previousPrefs);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: notificationPrefsKey });
    },
  });

  return {
    userSettings: userSettingsQuery.data,
    isLoadingSettings: userSettingsQuery.isLoading,
    updateUserSettings: updateUserSettingsMutation.mutateAsync,
    isUpdatingSettings: updateUserSettingsMutation.isPending,

    notificationPrefs: notificationPrefsQuery.data,
    isLoadingNotifications: notificationPrefsQuery.isLoading,
    updateNotificationPrefs: updateNotificationPrefsMutation.mutateAsync,
    isUpdatingNotifications: updateNotificationPrefsMutation.isPending,
  };
}
