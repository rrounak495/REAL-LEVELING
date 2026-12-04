/**
 * src/store/avatar.store.ts
 */
import { create } from 'zustand';
import { repositories } from '@/db/repositories';
import { useAuthStore } from './auth.store';
import { queryClient } from '@/lib/query-client';

// Using the exact paths and mismatched names discovered in the filesystem
export const AvatarAssets = {
  male: {
    1: require('../../assets/avatar-assets/male/male level 1.webp'),
    10: require('../../assets/avatar-assets/male/male level 10.webp'),
    25: require('../../assets/avatar-assets/male/male level 25.webp'),
    50: require('../../assets/avatar-assets/male/male level 50.webp'),
    75: require('../../assets/avatar-assets/male/male level 75.webp'),
    100: require('../../assets/avatar-assets/male/male level 100.webp'),
  },
  female: {
    1: require('../../assets/avatar-assets/female/female level 1.webp'),
    10: require('../../assets/avatar-assets/female/female level 10.webp'),
    25: require('../../assets/avatar-assets/female/female level 25.webp'),
    50: require('../../assets/avatar-assets/female/female level 50.webp'),
    75: require('../../assets/avatar-assets/female/female level 75.webp'),
    100: require('../../assets/avatar-assets/female/female level 100.webp'),
  },
};

type Gender = 'male' | 'female';

export interface AvatarState {
  gender: Gender;
  currentStageLevel: number;
  equipment: Record<string, string | null>;
  avatarUrl: string | null;
  isLoading: boolean;
  isUploading: boolean;

  setGender: (gender: Gender) => void;
  setAvatarUrl: (url: string | null) => void;
  hydrateFromRemote: (
    level: number,
    config: Record<string, any> | null | undefined,
    avatarUrl?: string | null,
  ) => void;
  fetchAvatarData: (userId: string, level: number) => Promise<void>;
  uploadAvatar: (
    userId: string,
    uri: string,
  ) => Promise<{ success: boolean; url?: string; error?: string }>;
  getAvatarImage: () => any; // Returns the React Native Image source object
  equipItem: (slotKey: string, itemId: string) => void;
  unequipItem: (slotKey: string) => void;
  reset: () => void;
}

export const useAvatarStore = create<AvatarState>((set, get) => ({
  gender: 'male',
  currentStageLevel: 1,
  equipment: {},
  avatarUrl: null,
  isLoading: false,
  isUploading: false,

  reset: () =>
    set({
      gender: 'male',
      currentStageLevel: 1,
      equipment: {},
      avatarUrl: null,
      isLoading: false,
      isUploading: false,
    }),

  setGender: (gender) => set({ gender }),
  setAvatarUrl: (avatarUrl) => set({ avatarUrl }),

  hydrateFromRemote: (level, config, avatarUrl) => {
    const thresholds = [100, 75, 50, 25, 10, 1];
    const currentStageLevel = thresholds.find((t) => level >= t) || 1;
    const cfg: any = config || {};
    const userGender: Gender =
      cfg.base_model === 'female' || cfg.base_model === 'default_female' ? 'female' : 'male';
    const equipment = {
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
    } as Record<string, string | null>;

    set({
      gender: userGender,
      currentStageLevel,
      equipment,
      avatarUrl: avatarUrl ?? null,
      isLoading: false,
    });
  },

  fetchAvatarData: async (userId: string, level: number) => {
    set({ isLoading: true });

    try {
      // 1. Fetch avatar config & profile concurrently
      const [configRes, profileRes] = await Promise.all([
        repositories.avatar.getAvatarConfig(userId),
        repositories.profiles.getProfile(userId),
      ]);

      const cfg: any = configRes.success ? configRes.data : {};
      const profile = profileRes.success ? profileRes.data : null;
      get().hydrateFromRemote(level, cfg, profile?.avatar_url || null);
    } catch {
      set({ isLoading: false });
    }
  },

  uploadAvatar: async (userId: string, uri: string) => {
    if (get().isUploading) {
      return { success: false, error: 'Upload already in progress' };
    }

    const previousAvatarUrl = get().avatarUrl;
    // 1. Optimistically display selected image immediately for instant UI feedback
    set({ avatarUrl: uri, isUploading: true });

    try {
      const uploadRes = await repositories.storage.uploadAvatar(userId, uri, previousAvatarUrl);

      if (!uploadRes.success) {
        set({ avatarUrl: previousAvatarUrl, isUploading: false });
        return {
          success: false,
          error: uploadRes.error?.message || 'Failed to upload image to storage',
        };
      }

      const publicUrl = uploadRes.data;

      // 2. Persist avatar_url in database profiles table
      const profileUpdateRes = await repositories.profiles.updateProfile(userId, {
        avatar_url: publicUrl,
      });

      if (!profileUpdateRes.success) {
        set({ avatarUrl: previousAvatarUrl, isUploading: false });
        return {
          success: false,
          error: profileUpdateRes.error?.message || 'Failed to update user profile in database',
        };
      }

      // 3. Update Zustand Store state with confirmed public URL
      set({ avatarUrl: publicUrl, isUploading: false });

      // 4. Update Auth Store user metadata for session consistency
      const currentUser = useAuthStore.getState().user;
      if (currentUser) {
        useAuthStore.setState((state) => ({
          user: state.user
            ? {
                ...state.user,
                user_metadata: {
                  ...state.user.user_metadata,
                  avatar_url: publicUrl,
                },
              }
            : null,
        }));
      }

      // 5. Directly update TanStack query data
      queryClient.setQueriesData({ queryKey: ['profile', 'comprehensive', userId] }, (old: any) => {
        if (!old) return old;
        return {
          ...old,
          profile: old.profile ? { ...old.profile, avatar_url: publicUrl } : old.profile,
        };
      });

      return { success: true, url: publicUrl };
    } catch (e: any) {
      set({ avatarUrl: previousAvatarUrl, isUploading: false });
      return { success: false, error: e?.message || 'An unexpected error occurred during upload' };
    }
  },

  getAvatarImage: () => {
    const state = get();
    if (
      state.avatarUrl &&
      typeof state.avatarUrl === 'string' &&
      state.avatarUrl.trim().length > 0 &&
      (state.avatarUrl.startsWith('http://') ||
        state.avatarUrl.startsWith('https://') ||
        state.avatarUrl.startsWith('file://') ||
        state.avatarUrl.startsWith('data:'))
    ) {
      return { uri: state.avatarUrl };
    }

    const stageLevel = state.currentStageLevel || 1;
    const validLevel = [1, 10, 25, 50, 75, 100].includes(stageLevel) ? stageLevel : 1;
    const genderKey: 'male' | 'female' = state.gender === 'female' ? 'female' : 'male';

    return AvatarAssets[genderKey][validLevel as 1 | 10 | 25 | 50 | 75 | 100];
  },

  equipItem: (slotKey: string, itemId: string) => {
    set((state) => ({
      equipment: {
        ...state.equipment,
        [slotKey]: itemId,
      },
    }));
  },

  unequipItem: (slotKey: string) => {
    set((state) => ({
      equipment: {
        ...state.equipment,
        [slotKey]: null,
      },
    }));
  },
}));
