/**
 * src/hooks/useProfileQueries.ts
 *
 * Canonical TanStack Query hook for Profile data, statistics, and mutations.
 * Integrates `profiles`, `user_progression`, `user_stats`, and `avatar_configs`.
 */
import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { repositories } from '@/db/repositories';
import { authService } from '@/features/auth/services';
import {
  isDefaultGeneratedUsername,
  mergeRemoteProfilePreservingCustom,
} from '@/features/profile/utils/profileIdentity';
import { useAuthStore } from '@/store/auth.store';
import { useProfileIdentityStore } from '@/store/profileIdentity.store';
import { useProgressionStore } from '@/store/progression.store';
import { useAvatarStore } from '@/store/avatar.store';
import type { Profile, ProfileUpdate } from '@/db/repositories/interfaces';

export interface ComprehensiveProfileData {
  profile: Profile | null;
  progression: {
    totalXp: number;
    currentLevel: number;
    coins: number;
    gems: number;
  };
  stats: {
    totalWorkouts: number;
    currentStreak: number;
    longestStreak: number;
    totalXpEarned: number;
    totalCoinsEarned: number;
    totalGemsEarned: number;
    totalPushups: number;
    totalSquats: number;
    totalDistanceKm: number;
  };
  rank: {
    rank: number;
    tier: string;
    percentile: number;
    rankCode?: string;
    rankName?: string;
  };
  avatar: {
    baseModel: 'default_male' | 'female';
    stageLevel: number;
    equipment: Record<string, string | null>;
  };
}

function getInitialProfileData(userId: string | undefined): ComprehensiveProfileData | undefined {
  if (!userId) return undefined;
  const authUser = useAuthStore.getState().user;
  const cachedIdentity = useProfileIdentityStore.getState().getIdentityForUser(userId);
  const progState = useProgressionStore.getState();
  const avatarState = useAvatarStore.getState();

  const metaCustom =
    (typeof authUser?.user_metadata?.['custom_username'] === 'string'
      ? authUser.user_metadata['custom_username']
      : null) ??
    (typeof authUser?.user_metadata?.['username'] === 'string'
      ? authUser.user_metadata['username']
      : null);

  // Never seed placeholder profile.username from Google full_name; doing so would shadow
  // persistent custom identity once AsyncStorage finishes hydrating.
  const customPlaceholderUsername =
    cachedIdentity?.hasCustomUsername && cachedIdentity.username?.trim()
      ? cachedIdentity.username.trim()
      : metaCustom && !isDefaultGeneratedUsername(metaCustom, userId)
        ? metaCustom.trim()
        : '';

  return {
    profile: {
      id: userId,
      username: customPlaceholderUsername,
      display_name: cachedIdentity?.displayName ?? null,
      bio: cachedIdentity?.bio ?? (authUser?.user_metadata?.['bio'] as string | null) ?? null,
      avatar_url:
        avatarState.avatarUrl ||
        cachedIdentity?.avatarUrl ||
        (authUser?.user_metadata?.['avatar_url'] as string | null) ||
        null,
      created_at: authUser?.created_at || new Date().toISOString(),
      updated_at: cachedIdentity?.updatedAt || new Date().toISOString(),
    } as unknown as Profile,
    progression: {
      totalXp: progState.totalXp || 0,
      currentLevel: progState.currentLevel || 1,
      coins: progState.coins || 0,
      gems: progState.gems || 0,
    },
    stats: {
      totalWorkouts: 0,
      currentStreak: 0,
      longestStreak: 0,
      totalXpEarned: progState.totalXp || 0,
      totalCoinsEarned: progState.coins || 0,
      totalGemsEarned: progState.gems || 0,
      totalPushups: 0,
      totalSquats: 0,
      totalDistanceKm: 0,
    },
    rank: {
      rank: 0,
      tier: 'Unranked',
      percentile: 0,
    },
    avatar: {
      baseModel: avatarState.gender === 'female' ? 'female' : 'default_male',
      stageLevel: avatarState.currentStageLevel || 1,
      equipment: avatarState.equipment || {},
    },
  };
}

export function useProfileQueries() {
  const queryClient = useQueryClient();
  const session = useAuthStore((state) => state.session);
  const userId = session?.user.id;

  const profileKey = ['profile', 'comprehensive', userId];

  // 1. Comprehensive Self Profile Query
  const profileQuery = useQuery({
    queryKey: profileKey,
    queryFn: async (): Promise<ComprehensiveProfileData> => {
      if (!userId) throw new Error('No authenticated user session');

      const [profileRes, progRes, statsRes, rankRes, avatarRes] = await Promise.all([
        repositories.profiles
          .getProfile(userId)
          .catch(() => ({ success: false, error: null, data: null })),
        repositories.progression
          .getProgression(userId)
          .catch(() => ({ success: false, error: null, data: null })),
        repositories.stats
          .getStats(userId)
          .catch(() => ({ success: false, error: null, data: null })),
        repositories.progression
          .getUserGlobalRank(userId)
          .catch(() => ({ success: false, error: null, data: null })),
        repositories.avatar
          .getAvatarConfig(userId)
          .catch(() => ({ success: false, error: null, data: null })),
      ]);

      const isStillCurrentUser = useAuthStore.getState().user?.id === userId;
      const cachedIdentity = useProfileIdentityStore.getState().getIdentityForUser(userId);
      const previousProfile =
        queryClient.getQueryData<ComprehensiveProfileData>(profileKey)?.profile ?? null;
      const fetchedProfile = profileRes.success ? profileRes.data : null;

      if (fetchedProfile && isStillCurrentUser) {
        useProfileIdentityStore.getState().syncFromRemoteProfile(userId, fetchedProfile);
        if (
          fetchedProfile.username?.trim() &&
          !isDefaultGeneratedUsername(fetchedProfile.username, userId)
        ) {
          useAuthStore
            .getState()
            .syncProfileMetadata(
              userId,
              fetchedProfile.username.trim(),
              fetchedProfile.display_name,
            );
        }
      }

      const profile = mergeRemoteProfilePreservingCustom(
        fetchedProfile,
        previousProfile,
        isStillCurrentUser
          ? useProfileIdentityStore.getState().getIdentityForUser(userId)
          : cachedIdentity,
        userId,
      );
      const progression =
        progRes.success && progRes.data
          ? {
              totalXp: progRes.data.total_xp,
              currentLevel: progRes.data.current_level,
              coins: progRes.data.coins,
              gems: progRes.data.gems,
            }
          : {
              totalXp: useProgressionStore.getState().totalXp || 0,
              currentLevel: useProgressionStore.getState().currentLevel || 1,
              coins: useProgressionStore.getState().coins || 0,
              gems: useProgressionStore.getState().gems || 0,
            };

      const stats =
        statsRes.success && statsRes.data
          ? {
              totalWorkouts: statsRes.data.total_workouts || 0,
              currentStreak: statsRes.data.current_streak || 0,
              longestStreak: statsRes.data.longest_streak || 0,
              totalXpEarned: statsRes.data.total_xp_earned || 0,
              totalCoinsEarned: statsRes.data.total_coins_earned || 0,
              totalGemsEarned: statsRes.data.total_gems_earned || 0,
              totalPushups: statsRes.data.total_pushups || 0,
              totalSquats: statsRes.data.total_squats || 0,
              totalDistanceKm: Number(statsRes.data.total_running_distance || 0),
            }
          : {
              totalWorkouts: 0,
              currentStreak: 0,
              longestStreak: 0,
              totalXpEarned: progression.totalXp,
              totalCoinsEarned: progression.coins,
              totalGemsEarned: progression.gems,
              totalPushups: 0,
              totalSquats: 0,
              totalDistanceKm: 0,
            };

      const rank =
        rankRes.success && rankRes.data
          ? {
              rank: rankRes.data.rank || 0,
              tier: rankRes.data.tier || 'STARTER',
              percentile: rankRes.data.percentile || 0,
              rankCode: rankRes.data.rank_code || 'R1',
              rankName: rankRes.data.rank_name || 'Starter',
            }
          : {
              rank: 0,
              tier: 'STARTER',
              percentile: 0,
              rankCode: 'R1',
              rankName: 'Starter',
            };

      const cfg: any = avatarRes.success ? avatarRes.data : {};
      const baseModel: 'default_male' | 'female' =
        cfg.base_model === 'female' ? 'female' : 'default_male';
      const thresholds = [100, 75, 50, 25, 10, 1];
      const stageLevel = thresholds.find((t) => progression.currentLevel >= t) || 1;

      const avatar = {
        baseModel,
        stageLevel,
        equipment: {
          helmet_id: cfg.helmet_id || null,
          hair_id: cfg.hair_id || null,
          face_id: cfg.face_id || null,
          armor_id: cfg.armor_id || null,
          weapon_id: cfg.weapon_id || null,
          gloves_id: cfg.gloves_id || null,
          boots_id: cfg.boots_id || null,
          ring_id: cfg.ring_id || null,
          aura_id: cfg.aura_id || null,
          title_id: cfg.title_id || null,
          frame_id: cfg.frame_id || null,
          background_id: cfg.background_id || null,
          animation_id: cfg.animation_id || null,
        } as Record<string, string | null>,
      };

      const resData = {
        profile,
        progression,
        stats,
        rank,
        avatar,
      };

      // Keep AvatarStore synchronized when avatar or profile data succeeded without wiping on failure
      if (avatarRes.success || profileRes.success) {
        useAvatarStore
          .getState()
          .hydrateFromRemote(
            progression.currentLevel,
            avatarRes.success ? cfg : null,
            profile?.avatar_url ?? useAvatarStore.getState().avatarUrl,
          );
      }

      return resData;
    },
    placeholderData: (prev) =>
      (prev?.profile?.id === userId ? prev : undefined) ?? getInitialProfileData(userId),
    enabled: !!userId,
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });

  // 2. Profile Update Mutation (Username, Display Name, Bio, Base Model)
  const updateProfileMutation = useMutation({
    mutationFn: async ({
      profileUpdates,
      baseModel,
    }: {
      profileUpdates: ProfileUpdate;
      baseModel?: 'default_male' | 'female';
    }) => {
      if (!userId) throw new Error('No user session');

      // 1. Update public.profiles
      const profileRes = await repositories.profiles.updateProfile(userId, profileUpdates);
      if (!profileRes.success) throw profileRes.error;

      // 2. Update avatar config if baseModel is provided
      if (baseModel) {
        const avatarRes = await repositories.avatar.updateAvatarConfig(userId, {
          base_model: baseModel,
        });
        if (!avatarRes.success) throw avatarRes.error;
        useAvatarStore.getState().setGender(baseModel === 'female' ? 'female' : 'male');
      }

      return profileRes.data;
    },
    onSuccess: (updatedProfile, variables) => {
      if (!userId || useAuthStore.getState().user?.id !== userId) return;

      const nextUsername =
        updatedProfile?.username?.trim() || variables.profileUpdates.username?.trim() || '';
      const nextDisplayName =
        updatedProfile && 'display_name' in updatedProfile
          ? updatedProfile.display_name
          : variables.profileUpdates.display_name;
      const nextBio =
        updatedProfile && 'bio' in updatedProfile
          ? updatedProfile.bio
          : variables.profileUpdates.bio;

      if (nextUsername) {
        useProfileIdentityStore.getState().setCustomIdentity({
          userId,
          username: nextUsername,
          ...(nextDisplayName !== undefined ? { displayName: nextDisplayName } : {}),
          ...(nextBio !== undefined ? { bio: nextBio } : {}),
          ...(updatedProfile?.avatar_url !== undefined
            ? { avatarUrl: updatedProfile.avatar_url }
            : {}),
        });

        useAuthStore.getState().syncProfileMetadata(userId, nextUsername, nextDisplayName);

        // Best-effort sync to auth metadata so immediate post-relogin renders also carry the custom username.
        // Authoritative persistence remains public.profiles + profileIdentityStore.
        authService
          .updateUser({
            data: {
              username: nextUsername,
              custom_username: nextUsername,
              ...(nextDisplayName !== undefined ? { display_name: nextDisplayName } : {}),
            },
          })
          .catch(() => {});
      }

      queryClient.setQueryData(profileKey, (old: ComprehensiveProfileData | undefined) => {
        if (!old) return old;
        return {
          ...old,
          profile: updatedProfile
            ? updatedProfile
            : old.profile
              ? {
                  ...old.profile,
                  ...variables.profileUpdates,
                }
              : old.profile,
          avatar: {
            ...old.avatar,
            baseModel: variables.baseModel ?? old.avatar.baseModel,
          },
        };
      });
      queryClient.invalidateQueries({ queryKey: profileKey });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
  });

  // 3. Synchronize with Zustand Stores when query succeeds (single refetch avoids 4 duplicate requests)
  const { refetch: refetchProfileQuery } = profileQuery;
  const refetchProfile = useCallback(async () => {
    if (!userId) return;
    const res = await refetchProfileQuery();
    if (res.isError || !res.data) return;
    const fresh = res.data;
    useProgressionStore.setState({
      totalXp: fresh.progression.totalXp,
      currentLevel: fresh.progression.currentLevel,
      coins: fresh.progression.coins,
      gems: fresh.progression.gems,
      globalRank: fresh.rank.rank,
      globalPercentile: fresh.rank.percentile,
      currentRank: fresh.rank.rankName || fresh.rank.tier,
    });
    useAvatarStore.getState().hydrateFromRemote(
      fresh.progression.currentLevel,
      {
        base_model: fresh.avatar.baseModel,
        ...fresh.avatar.equipment,
      },
      fresh.profile?.avatar_url ?? null,
    );
  }, [userId, refetchProfileQuery]);

  return {
    profileData: profileQuery.data,
    isLoading: profileQuery.isLoading,
    isRefetching: profileQuery.isRefetching,
    error: profileQuery.error,
    refetchProfile,
    updateProfile: updateProfileMutation.mutateAsync,
    isUpdating: updateProfileMutation.isPending,
    updateError: updateProfileMutation.error,
  };
}
