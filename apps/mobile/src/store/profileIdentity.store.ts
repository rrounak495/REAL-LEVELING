/**
 * src/store/profileIdentity.store.ts
 *
 * Durable user-scoped profile identity store backed by AsyncStorage (`mmkvZustandStorage`).
 * Persisted under key `state-profile-identity-store` so it survives app termination and force-stop,
 * and is automatically wiped on sign-out by `clearUserZustandStores()`.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { mmkvZustandStorage } from '@lib/storage';
import {
  isDefaultGeneratedUsername,
  type ProfileIdentitySnapshot,
  type ProfileRecordLike,
} from '@/features/profile/utils/profileIdentity';

interface ProfileIdentityState {
  identity: ProfileIdentitySnapshot | null;
}

interface ProfileIdentityActions {
  setCustomIdentity: (params: {
    userId: string;
    username: string;
    displayName?: string | null;
    avatarUrl?: string | null;
    bio?: string | null;
  }) => void;
  syncFromRemoteProfile: (userId: string, profile: ProfileRecordLike | null | undefined) => void;
  getIdentityForUser: (userId: string | null | undefined) => ProfileIdentitySnapshot | null;
  reset: () => void;
}

type ProfileIdentityStore = ProfileIdentityState & ProfileIdentityActions;

export const useProfileIdentityStore = create<ProfileIdentityStore>()(
  persist(
    immer((set, get) => ({
      identity: null,

      setCustomIdentity: ({ userId, username, displayName, avatarUrl, bio }) => {
        const cleanUsername = username.trim();
        if (!userId || !cleanUsername) return;

        set((state) => {
          const prev = state.identity?.userId === userId ? state.identity : null;
          state.identity = {
            userId,
            username: cleanUsername,
            displayName: displayName !== undefined ? displayName : (prev?.displayName ?? null),
            avatarUrl: avatarUrl !== undefined ? avatarUrl : (prev?.avatarUrl ?? null),
            bio: bio !== undefined ? bio : (prev?.bio ?? null),
            hasCustomUsername: !isDefaultGeneratedUsername(cleanUsername, userId),
            updatedAt: new Date().toISOString(),
          };
        });
      },

      syncFromRemoteProfile: (userId, profile) => {
        if (!userId || !profile) return;
        if (profile.id && profile.id !== userId) return;

        const remoteUsername = profile.username?.trim() || null;
        const remoteIsCustom = !isDefaultGeneratedUsername(remoteUsername, userId);

        set((state) => {
          const prev = state.identity?.userId === userId ? state.identity : null;

          // If DB reports a custom username, it is authoritative.
          // If local already holds a confirmed custom username and remote returned blank/default,
          // preserve the custom username instead of reverting to default/Google fallback.
          const resolvedUsername = remoteIsCustom
            ? remoteUsername
            : prev?.hasCustomUsername && prev.username
              ? prev.username
              : remoteUsername;

          const resolvedHasCustom = remoteIsCustom || Boolean(prev?.hasCustomUsername);

          state.identity = {
            userId,
            username: resolvedUsername,
            displayName: profile.display_name ?? prev?.displayName ?? null,
            avatarUrl: profile.avatar_url ?? prev?.avatarUrl ?? null,
            bio: profile.bio ?? prev?.bio ?? null,
            hasCustomUsername: resolvedHasCustom,
            updatedAt: new Date().toISOString(),
          };
        });
      },

      getIdentityForUser: (userId) => {
        if (!userId) return null;
        const current = get().identity;
        return current && current.userId === userId ? current : null;
      },

      reset: () => {
        set((state) => {
          state.identity = null;
        });
      },
    })),
    {
      name: 'profile-identity-store',
      storage: createJSONStorage(() => mmkvZustandStorage),
    },
  ),
);
