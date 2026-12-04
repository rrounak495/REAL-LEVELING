import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import * as Haptics from 'expo-haptics';
import { repositories } from '@/db/repositories';

export function useFriendPrivacy(userId?: string | null) {
  const queryClient = useQueryClient();
  const queryKey = ['profile', 'friend_privacy', userId || ''];

  const privacyQuery = useQuery<boolean>({
    queryKey,
    queryFn: async () => {
      if (!userId) return false;
      const res = await repositories.profiles.getFriendPrivacy(userId);
      if (!res.success) throw res.error;
      return res.data;
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 5, // 5 min cache
  });

  const toggleMutation = useMutation({
    mutationFn: async (newValue: boolean) => {
      if (!userId) throw new Error('User session is required');
      const res = await repositories.profiles.updateFriendPrivacy(userId, newValue);
      if (!res.success) throw res.error;
      return res.data;
    },
    onMutate: async (newValue: boolean) => {
      // 1. Cancel ongoing queries for this key
      await queryClient.cancelQueries({ queryKey });

      // 2. Snapshot the previous value
      const previousValue = queryClient.getQueryData<boolean>(queryKey) ?? false;

      // 3. Optimistically update TanStack Query cache
      queryClient.setQueryData<boolean>(queryKey, newValue);

      // Return context with rollback snapshot
      return { previousValue };
    },
    onError: (err: unknown, _newValue, context) => {
      // Rollback to previous value on failure
      if (context?.previousValue !== undefined) {
        queryClient.setQueryData<boolean>(queryKey, context.previousValue);
      }
      const msg = err instanceof Error ? err.message : 'Could not update privacy setting.';
      Alert.alert('Privacy Update Failed', msg);
    },
    onSettled: () => {
      // Invalidate relevant queries to keep UI synchronized
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ['profile', 'comprehensive', userId] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard', 'friends'] });
      queryClient.invalidateQueries({ queryKey: ['hunters', 'search'] });
    },
  });

  const handleToggle = (value: boolean) => {
    if (toggleMutation.isPending || !userId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    toggleMutation.mutate(value);
  };

  return {
    isPrivate: privacyQuery.data ?? false,
    isLoading: privacyQuery.isLoading,
    isUpdating: toggleMutation.isPending,
    togglePrivacy: handleToggle,
  };
}
