/**
 * store/auth.store.ts — Authentication State
 *
 * WHY ZUSTAND FOR AUTH STATE:
 * Auth state (session, user) is read by almost every component.
 * Zustand's selector-based subscriptions ensure components only
 * re-render when their specific slice changes — not on every auth event.
 *
 * PERSISTENCE STRATEGY:
 * Only `isOnboarded` is persisted to AsyncStorage via `mmkvZustandStorage`;
 * `session` and `user` are stored in SecureStore via Supabase Auth.
 * `isLoading` and `isInitialized` are always derived fresh on app start.
 * This prevents stale loading states from persisting across restarts.
 *
 * USAGE:
 *   // Read a single value (minimal re-renders):
 *   const session = useAuthStore((s) => s.session);
 *
 *   // Read multiple values:
 *   const { session, user } = useAuthStore();
 *
 *   // Call an action:
 *   const signOut = useAuthStore((s) => s.signOut);
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type { Session, User } from '@supabase/supabase-js';
import { authService } from '@/features/auth/services';
import { mmkvZustandStorage } from '@lib/storage';
import { performSignOutCleanup } from '@lib/auth-cleanup';
import {
  applyCustomUsernameToAuthMetadata,
  preserveCustomUsernameOnSessionUser,
} from '@/features/profile/utils/profileIdentity';
import { useProfileIdentityStore } from '@/store/profileIdentity.store';

// ── State Shape ───────────────────────────────────────────────────────────
interface AuthState {
  /** The current Supabase session. Null if unauthenticated. */
  session: Session | null;
  /** The current authenticated user. Null if unauthenticated. */
  user: User | null;
  /**
   * True during async auth operations (sign-in, sign-up, refresh).
   * NOT persisted — always starts false on app launch.
   */
  isLoading: boolean;
  /**
   * True once the initial session check (getSession()) completes.
   * Used to block routing until we know if the user is logged in.
   * NOT persisted — always starts false on app launch.
   */
  isInitialized: boolean;
  /**
   * Authoritative flag indicating onboarding completion (from profiles.onboarding_status
   * or auth user_metadata). Persisted to MMKV for fast app launches.
   */
  isOnboarded: boolean;
  /**
   * True when a password recovery session is active.
   * Prevents auth layout guards from redirecting the user to tabs/onboarding
   * until password reset is completed or cancelled.
   * NOT persisted.
   */
  isPasswordRecovery: boolean;
  /**
   * Cached incoming deep link URL for password recovery.
   * Transferred from root layout to reset-password screen during deep link routing.
   * NOT persisted.
   */
  recoveryUrl: string | null;
}

// ── Actions Shape ─────────────────────────────────────────────────────────
interface AuthActions {
  setSession: (session: Session | null) => void;
  setLoading: (loading: boolean) => void;
  setInitialized: (initialized: boolean) => void;
  setIsOnboarded: (isOnboarded: boolean) => void;
  setIsPasswordRecovery: (isRecovering: boolean) => void;
  setRecoveryUrl: (url: string | null) => void;
  syncProfileMetadata: (userId: string, username: string, displayName?: string | null) => void;
  signOut: () => Promise<void>;
}

type AuthStore = AuthState & AuthActions;

// ── Store ─────────────────────────────────────────────────────────────────
export const useAuthStore = create<AuthStore>()(
  persist(
    immer((set) => ({
      // Initial state
      session: null,
      user: null,
      isLoading: false,
      isInitialized: false,
      isOnboarded: false,
      isPasswordRecovery: false,
      recoveryUrl: null,

      // ── Actions ─────────────────────────────────────────────────────
      setSession: (session) => {
        const cachedIdentity = useProfileIdentityStore.getState().identity;
        const safeUser = session?.user
          ? (preserveCustomUsernameOnSessionUser(session.user, cachedIdentity) ?? session.user)
          : null;
        const safeSession = session && safeUser ? { ...session, user: safeUser } : session;

        set((state) => {
          state.session = safeSession;
          state.user = safeUser;
          if (safeUser?.user_metadata?.['onboarding_completed'] === true) {
            state.isOnboarded = true;
          }
        });
      },

      setLoading: (isLoading) => {
        set((state) => {
          state.isLoading = isLoading;
        });
      },

      setInitialized: (isInitialized) => {
        set((state) => {
          state.isInitialized = isInitialized;
        });
      },

      setIsOnboarded: (isOnboarded) => {
        set((state) => {
          state.isOnboarded = isOnboarded;
        });
      },

      setIsPasswordRecovery: (isPasswordRecovery) => {
        set((state) => {
          state.isPasswordRecovery = isPasswordRecovery;
        });
      },

      setRecoveryUrl: (recoveryUrl) => {
        set((state) => {
          state.recoveryUrl = recoveryUrl;
        });
      },

      syncProfileMetadata: (userId, username, displayName) => {
        if (!userId || !username.trim()) return;
        set((state) => {
          if (state.user && state.user.id === userId) {
            state.user = {
              ...state.user,
              user_metadata: applyCustomUsernameToAuthMetadata(
                state.user.user_metadata,
                username,
                displayName,
              ),
            };
          }
          if (state.session?.user && state.session.user.id === userId) {
            state.session = {
              ...state.session,
              user: {
                ...state.session.user,
                user_metadata: applyCustomUsernameToAuthMetadata(
                  state.session.user.user_metadata,
                  username,
                  displayName,
                ),
              },
            };
          }
        });
      },

      signOut: async () => {
        try {
          await authService.signOut();
        } finally {
          await performSignOutCleanup();
          set((state) => {
            state.session = null;
            state.user = null;
            state.isLoading = false;
            state.isOnboarded = false;
            state.isPasswordRecovery = false;
            state.recoveryUrl = null;
          });
        }
      },
    })),
    {
      name: 'auth-store',
      storage: createJSONStorage(() => mmkvZustandStorage),
      // Persist only non-sensitive launch routing flag; session/JWTs stay exclusively in SecureStore
      partialize: (state) => ({
        isOnboarded: state.isOnboarded,
      }),
    },
  ),
);

// Ensure AsyncStorage hydration of profileIdentityStore patches any active session
// acquired before hydration finished so Google metadata cannot briefly shadow custom usernames.
useProfileIdentityStore.persist?.onFinishHydration?.((hydrated) => {
  const cached = hydrated?.identity ?? null;
  if (!cached?.userId || !cached.hasCustomUsername || !cached.username) return;
  const activeSession = useAuthStore.getState().session;
  if (activeSession?.user?.id === cached.userId) {
    useAuthStore.getState().setSession(activeSession);
  }
});

// ── Selectors ─────────────────────────────────────────────────────────────
// Pre-built selectors for common access patterns.
// Using selectors prevents object creation on every render.
export const selectIsAuthenticated = (state: AuthStore): boolean => state.session !== null;
export const selectUserId = (state: AuthStore): string | undefined => state.user?.id;
export const selectUserEmail = (state: AuthStore): string | undefined => state.user?.email;
export const selectIsOnboarded = (state: AuthStore): boolean =>
  state.isOnboarded || state.user?.user_metadata?.['onboarding_completed'] === true;
