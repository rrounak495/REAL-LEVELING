/**
 * lib/auth-cleanup.ts — Unified Auth State Purge
 *
 * Single shared cleanup routine resetting in-memory stores,
 * React Query cache, and MMKV/AsyncStorage user state.
 *
 * Invoked synchronously / awaited by:
 * 1. auth.store.ts -> signOut()
 * 2. _layout.tsx -> onAuthStateChange('SIGNED_OUT')
 */
import { useOnboardingStore } from '@/store/onboarding.store';
import { useAICoachStore } from '@/store/aiCoach.store';
import { useProgressionStore } from '@/store/progression.store';
import { useChapterStore } from '@/store/chapter.store';
import { useHistoryStore } from '@/store/history.store';
import { useSessionStore } from '@/store/session.store';
import { useHabitStore } from '@/store/habit.store';
import { useDashboardStore } from '@/store/dashboard.store';
import { useAvatarStore } from '@/store/avatar.store';
import { useSocialStore } from '@/store/social.store';
import { useProfileIdentityStore } from '@/store/profileIdentity.store';
import { queryClient } from './query-client';
import { clearUserZustandStores } from './storage';

export async function performSignOutCleanup(): Promise<void> {
  try {
    // 1. Reset in-memory wizard, progression, dashboard & transient user stores
    useOnboardingStore.getState().reset();
    useAICoachStore.getState().clearMessages();
    useProgressionStore.getState().reset();
    useChapterStore.getState().reset();
    useHistoryStore.getState().clearHistory();
    useSessionStore.getState().resetSession();
    useHabitStore.getState().resetDailyHabits();
    useDashboardStore.getState().reset();
    useAvatarStore.getState().reset();
    useSocialStore.getState().reset();
    useProfileIdentityStore.getState().reset();

    // 2. Purge TanStack React Query cache to prevent PII leakage
    queryClient.clear();

    // 3. Purge user-scoped MMKV / AsyncStorage persistent state (preserves device settings)
    await clearUserZustandStores();
  } catch (error) {
    console.warn('[AuthCleanup] Warning during sign-out cleanup:', error);
  }
}
