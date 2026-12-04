import { Alert } from 'react-native';
import { create } from 'zustand';
import { repositories } from '@/core/di/RepositoryProvider';
import { repositories as dbRepositories } from '@/db/repositories';
import { services } from '@/core/di/ServiceProvider';
import { type Goal, type GoalProgress as UIGoalProgress } from '@/types/goal.types';
import { type DailyProgressData } from '@/types/progress.types';
import { type MissionBoardData, type Mission as UIMission } from '@/types/mission.types';
import { type SystemMessageData } from '@/types/system.types';
import { useAuthStore } from './auth.store';
import { useHistoryStore } from './history.store';
import { useProgressionStore, getXpRequiredForNextLevel } from './progression.store';
import { useAvatarStore } from './avatar.store';
import { useProfileIdentityStore } from './profileIdentity.store';
import { RewardOrchestrator } from '@/features/rewards/services/RewardOrchestrator';
import { queryClient } from '@/lib/query-client';

interface DashboardState {
  // UI Data
  goal: Goal | undefined;
  goalProgress: UIGoalProgress | undefined;
  progressData: DailyProgressData | undefined;
  missionBoardData: MissionBoardData | undefined;
  systemMessage: SystemMessageData | undefined;
  hunterProfile: { level: number; xp: number; xpRequired: number } | undefined;
  streakState: any | undefined; // Sprint 2E streak state
  streakHistoryDates: string[];
  isLoading: boolean;
  focusMissionId: string | null;
  isPremium: boolean;
  completingMissionIds: Record<string, boolean>;

  // Actions
  initialize: () => Promise<void>;
  refresh: (force?: boolean) => Promise<void>;
  startMission: (missionId: string) => Promise<void>;
  pauseMission: (missionId: string) => Promise<void>;
  resumeMission: (missionId: string) => Promise<void>;
  completeMission: (missionId: string) => Promise<void>;
  updateMissionProgress: (
    missionId: string,
    metadataUpdates: Record<string, any>,
    currentValue?: number,
  ) => Promise<void>;
  exitFocus: () => void;
  recoverStreak: () => Promise<void>;
  forfeitStreak: () => Promise<void>;
  reset: () => void;
}

const DASHBOARD_FRESH_MS = 30_000;
let inFlightRefreshPromise: Promise<void> | null = null;
let inFlightRefreshUserId: string | null = null;
let dashboardRefreshVersion = 0;
let lastFetchedAt = 0;
let lastFetchedUserId: string | null = null;

export const useDashboardStore = create<DashboardState>((set, get) => ({
  goal: undefined,
  goalProgress: undefined,
  progressData: undefined,
  missionBoardData: undefined,
  systemMessage: undefined,
  hunterProfile: undefined,
  streakState: undefined,
  streakHistoryDates: [],
  isLoading: true,
  focusMissionId: null,
  isPremium: false,
  completingMissionIds: {},

  reset: () => {
    dashboardRefreshVersion++;
    inFlightRefreshPromise = null;
    inFlightRefreshUserId = null;
    lastFetchedAt = 0;
    lastFetchedUserId = null;
    set({
      goal: undefined,
      goalProgress: undefined,
      progressData: undefined,
      missionBoardData: undefined,
      systemMessage: undefined,
      hunterProfile: undefined,
      streakState: undefined,
      streakHistoryDates: [],
      isLoading: false,
      focusMissionId: null,
      isPremium: false,
      completingMissionIds: {},
    });
  },

  initialize: async () => {
    const userId = useAuthStore.getState().user?.id;
    const isFresh =
      Boolean(userId) &&
      userId === lastFetchedUserId &&
      Boolean(get().missionBoardData) &&
      Date.now() - lastFetchedAt < DASHBOARD_FRESH_MS;

    if (isFresh) {
      return;
    }

    if (!get().missionBoardData) {
      set({ isLoading: true });
    }
    try {
      await get().refresh();
    } finally {
      set({ isLoading: false });
    }
  },

  refresh: async (force = false) => {
    const userId = useAuthStore.getState().user?.id;
    if (!userId) return;

    if (!force && inFlightRefreshPromise && inFlightRefreshUserId === userId) {
      return inFlightRefreshPromise;
    }

    const captureVersion = ++dashboardRefreshVersion;
    inFlightRefreshUserId = userId;
    const currentRefreshPromise = (async () => {
      try {
        // Run independent startup/dashboard reads in parallel instead of a sequential waterfall.
        const [, didReset, activeGoal, streak, profileRes, avatarRes, initialMissions] =
          await Promise.all([
            useProgressionStore.getState().fetchFromRemote(userId, force),
            services.dailyLifecycle.processDailyReset(userId),
            repositories.goal.getActiveGoal(userId),
            repositories.streak.getStreak(userId),
            dbRepositories.profiles
              .getProfile(userId)
              .catch(() => ({ success: false as const, error: null, data: null })),
            dbRepositories.avatar
              .getAvatarConfig(userId)
              .catch(() => ({ success: false as const, error: null, data: null })),
            repositories.mission.getTodayMissions(userId),
          ]);

        if (
          captureVersion !== dashboardRefreshVersion ||
          useAuthStore.getState().user?.id !== userId
        ) {
          return;
        }

        if (didReset) {
          console.log('[Dashboard Store] Daily reset occurred, forcing fresh state fetch.');
        }

        // 1. Goal Engine
        let mappedGoal: Goal | undefined;
        let mappedProgress: UIGoalProgress | undefined;

        if (activeGoal) {
          mappedGoal = {
            id: activeGoal.id,
            title: activeGoal.title,
            category: activeGoal.category as any,
            durationDays: activeGoal.durationDays as any,
            startDate: activeGoal.startDate,
            status:
              activeGoal.status === 'DRAFT'
                ? 'draft'
                : activeGoal.status === 'COMPLETED'
                  ? 'completed'
                  : activeGoal.status === 'ABANDONED'
                    ? 'abandoned'
                    : 'active',
            createdAt: activeGoal.createdAt,
            updatedAt: activeGoal.updatedAt,
            ...(activeGoal.description ? { description: activeGoal.description } : {}),
          };

          const progress = await repositories.goal.getGoalProgress(activeGoal.id);
          if (progress) {
            mappedProgress = {
              currentDay: progress.currentDay,
              completedDays: progress.completedDays,
              percentComplete: progress.percentComplete,
              ...(progress.statusMessage ? { statusMessage: progress.statusMessage } : {}),
            };
          }
        }

        // 2. Progress Engine (Level, XP, Streak) — Authoritative from Progression Store
        const progState = useProgressionStore.getState();
        const currentLevel = progState.currentLevel || 1;
        const xpEarned = progState.totalXp || 0;
        const xpRequired = getXpRequiredForNextLevel(currentLevel);

        const streakHistoryDates =
          streak?.completedDates ?? (await repositories.streak.getCompletedDates(userId));

        const profileRow = profileRes.success ? profileRes.data : null;
        if (profileRow) {
          useProfileIdentityStore.getState().syncFromRemoteProfile(userId, profileRow);
        }
        if (avatarRes.success || profileRes.success) {
          useAvatarStore
            .getState()
            .hydrateFromRemote(
              currentLevel,
              avatarRes.success ? avatarRes.data : null,
              profileRow?.avatar_url ?? useAvatarStore.getState().avatarUrl,
            );
        }

        const hunterProfile = {
          level: currentLevel,
          xp: xpEarned,
          xpRequired,
        };

        // 3. Mission Engine (Smart Sorting & Priority)
        const experienceLevel = (profileRow as any)?.fitness_experience || 'BEGINNER';

        // Keep user timezone in sync with profile in background
        const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        if (profileRow && (profileRow as any).timezone !== localTimezone) {
          repositories.profile
            .updateProfile(userId, { timezone: localTimezone } as any)
            .catch((e) => console.warn('[DashboardStore] Timezone sync error:', e));
        }

        // Only generate & re-fetch missions if a daily reset occurred or none exist yet
        let missions = initialMissions;
        if (didReset || missions.length === 0) {
          await repositories.mission.generateDailyMissionsRPC(userId, experienceLevel);
          missions = await repositories.mission.getTodayMissions(userId);
        }

        if (
          captureVersion !== dashboardRefreshVersion ||
          useAuthStore.getState().user?.id !== userId
        ) {
          return;
        }

        const CATEGORY_SORT_ORDER: Record<string, number> = {
          FITNESS: 1,
          HYDRATION: 2,
          DEEP_WORK: 3,
          MINDFULNESS: 4,
          RECOVERY: 4,
        };

        const sortedMissions = [...missions].sort((a, b) => {
          const aIsSystem =
            (a as any).type === 'CORE' ||
            (a as any).type === 'SYSTEM' ||
            (a as any).missionType === 'system';
          const bIsSystem =
            (b as any).type === 'CORE' ||
            (b as any).type === 'SYSTEM' ||
            (b as any).missionType === 'system';

          if (aIsSystem && bIsSystem) {
            const aCat = CATEGORY_SORT_ORDER[a.category?.toUpperCase()] || 99;
            const bCat = CATEGORY_SORT_ORDER[b.category?.toUpperCase()] || 99;
            return aCat - bCat;
          }

          if (aIsSystem) return -1;
          if (bIsSystem) return 1;

          // Active/In Progress always first for custom habits
          if (a.status === 'IN_PROGRESS' && b.status !== 'IN_PROGRESS') return -1;
          if (b.status === 'IN_PROGRESS' && a.status !== 'IN_PROGRESS') return 1;

          return 0;
        });

        // Ensure deduplication by canonical title or id in store state
        const seenMissionKeys = new Set<string>();
        const deduplicatedMissions = sortedMissions.filter((m) => {
          const key = m.title ? m.title.trim().toLowerCase() : m.id;
          if (seenMissionKeys.has(key)) return false;
          seenMissionKeys.add(key);
          return true;
        });

        // Map domain missions to UI missions
        const uiMissions: UIMission[] = deduplicatedMissions.map((m, index) => ({
          id: m.id,
          title: m.title,
          category: (m as any).category || (m as any).metadata?.category,
          status:
            m.status === 'COMPLETED' || m.status === 'FAILED' || m.status === 'SKIPPED'
              ? 'completed'
              : m.status === 'IN_PROGRESS'
                ? 'active'
                : m.status === 'PAUSED'
                  ? 'paused'
                  : 'available',
          difficulty:
            m.difficulty === 'BEGINNER'
              ? 'easy'
              : m.difficulty === 'INTERMEDIATE'
                ? 'normal'
                : m.difficulty === 'EXPERIENCED'
                  ? 'hard'
                  : 'elite',
          reward: { xp: m.xpReward },
          isPrimary: index === 0,
          ...(m.description ? { description: m.description } : {}),

          // Pass through new metadata and targeting
          currentProgress: (m as any).currentValue || 0,
          targetValue: (m as any).targetValue,
          targetUnit: (m as any).targetUnit,
          metadata: (m as any).metadata,
          isCompleting: !!get()?.completingMissionIds?.[m.id],
        }));

        const totalMissionsCount = uiMissions.length;
        const completedMissionsCount = uiMissions.filter((m) => m.status === 'completed').length;
        const dailyCompletionPercent =
          totalMissionsCount > 0
            ? Math.round((completedMissionsCount / totalMissionsCount) * 100)
            : mappedProgress?.percentComplete || 0;

        const firstChallengeMission = missions.find((m) => (m as any).metadata?.day);
        const challengeDay = (firstChallengeMission as any)?.metadata?.day || 1;
        const isCheckpoint = missions.some((m) => (m as any).metadata?.is_checkpoint);
        const challengeTier = (firstChallengeMission as any)?.metadata?.tier || experienceLevel;

        const currentStreakValue =
          (streak as any)?.current_streak ?? streak?.currentDailyStreak ?? 0;
        const streakSuffix = currentStreakValue === 1 ? 'Day' : 'Days';

        const progressData: DailyProgressData = {
          subtitle: `Level ${currentLevel}`,
          summary: `${xpEarned} / ${xpRequired} XP to next level`,
          metrics: [
            { id: '1', value: `Day ${challengeDay}`, label: 'Challenge Day' },
            { id: '2', value: String(xpEarned), label: 'Total XP' },
            { id: '3', value: `${dailyCompletionPercent}%`, label: 'Completion' },
            {
              id: '4',
              value: `${currentStreakValue} ${streakSuffix}`,
              label: 'Active Streak',
            },
          ],
        };

        const missionBoardData: MissionBoardData = {
          title: isCheckpoint ? `CHECKPOINT: DAY ${challengeDay}` : `DAY ${challengeDay} CHALLENGE`,
          subtitle: `${challengeTier.toUpperCase()} • 100 XP TOTAL`,
          missions: uiMissions,
          summary: `${completedMissionsCount} of ${totalMissionsCount} Completed (${dailyCompletionPercent}%)`,
        };

        // 4. System Message (Intelligent AI Context)
        const allCompleted =
          uiMissions.length > 0 && uiMissions.every((m) => m.status === 'completed');
        let systemMessageText =
          'REAL LEVELING requires you to complete your daily missions. No shortcuts. Progress is earned through action.';
        let systemType: 'insight' | 'alert' | 'achievement' | 'system_update' = 'insight';
        let badge: 'INFO' | 'LEVEL_UP' | 'WARNING' | 'MISSION' | 'ACHIEVEMENT' | undefined =
          undefined;

        // Removed unused hour variable

        if (allCompleted) {
          systemMessageText =
            'All objectives cleared. Prepare for tomorrow or explore legendary quests.';
          systemType = 'achievement';
          badge = 'ACHIEVEMENT';
        }

        const systemMessage: SystemMessageData = {
          text: systemMessageText,
          type: systemType,
          ...(badge ? { badge } : {}),
          timestamp: new Date().toISOString(),
        };

        // 5. Premium Check (derived from fetched profile row to avoid duplicate query)
        let isPremium = false;
        if (profileRow) {
          isPremium = (profileRow as any).premium_status === 'PREMIUM';
        } else {
          try {
            isPremium = await services.premiumValidation.hasFeatureAccess(
              userId,
              'ADVANCED_AI_COACHING',
            );
          } catch (e) {
            console.warn('Premium check failed:', e);
          }
        }

        let currentFocusId = get().focusMissionId;
        if (!currentFocusId) {
          const inProgress = uiMissions.find((m) => m.status === 'active');
          if (inProgress) currentFocusId = inProgress.id;
        }

        lastFetchedAt = Date.now();
        lastFetchedUserId = userId;

        set({
          goal: mappedGoal,
          goalProgress: mappedProgress,
          progressData,
          missionBoardData,
          systemMessage,
          hunterProfile,
          streakState: streak,
          streakHistoryDates: streakHistoryDates || [],
          focusMissionId: currentFocusId,
          isPremium,
        });
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        if (captureVersion === dashboardRefreshVersion) {
          inFlightRefreshPromise = null;
          inFlightRefreshUserId = null;
        }
      }
    })();

    inFlightRefreshPromise = currentRefreshPromise;
    return currentRefreshPromise;
  },

  startMission: async (missionId: string) => {
    try {
      await services.missionCompletion.startMission(missionId);
      set({ focusMissionId: missionId });
      await get().refresh();
    } catch (e) {
      console.error('Failed to start mission:', e);
    }
  },

  pauseMission: async (missionId: string) => {
    try {
      await services.missionCompletion.pauseMission(missionId);
      await get().refresh();
    } catch (e) {
      console.error('Failed to pause mission:', e);
    }
  },

  resumeMission: async (missionId: string) => {
    try {
      await services.missionCompletion.resumeMission(missionId);
      set({ focusMissionId: missionId });
      await get().refresh();
    } catch (e) {
      console.error('Failed to resume mission:', e);
    }
  },

  completeMission: async (missionId: string) => {
    console.log('[DEBUG] completeMission called with missionId:', missionId);

    // 1. Guard against concurrent in-flight requests for the same mission
    if (get().completingMissionIds[missionId]) {
      console.warn('[DashboardStore] Mission completion already in flight:', missionId);
      return;
    }

    const state = get();
    const mission = state.missionBoardData?.missions.find((m) => m.id === missionId);

    // 2. If mission is already completed in store, refresh state and return idempotently
    if (mission && mission.status === 'completed') {
      console.log(
        '[DashboardStore] Mission is already marked completed, refreshing state:',
        missionId,
      );
      await get().refresh();
      return;
    }

    // Save previous snapshot for rollback if needed
    const previousMissions = state.missionBoardData?.missions;

    // 3. Optimistic UI: Mark mission completed immediately and track in-flight lock to prevent double-taps
    set((s) => ({
      completingMissionIds: { ...s.completingMissionIds, [missionId]: true },
      missionBoardData: s.missionBoardData
        ? {
            ...s.missionBoardData,
            missions: s.missionBoardData.missions.map((m) =>
              m.id === missionId
                ? {
                    ...m,
                    status: 'completed' as const,
                    isCompleting: false,
                    currentProgress: m.targetValue !== undefined ? m.targetValue : 1,
                  }
                : m,
            ),
          }
        : s.missionBoardData,
    }));

    try {
      const actualValue = mission?.targetValue !== undefined ? mission.targetValue : 1;

      console.log('[DEBUG] actualValue calculated as:', actualValue);
      console.log('[DEBUG] calling services.missionCompletion.completeMission');

      const result = await services.missionCompletion.completeMission(missionId, actualValue);

      console.log('[DEBUG] services.missionCompletion.completeMission succeeded');
      set({ focusMissionId: null });

      const prog = result.progression as any;
      const userId = useAuthStore.getState().user?.id;
      if (userId && prog) {
        // RewardOrchestrator authoritatively manages XP overlay, Level Up modal, and store sync
        await RewardOrchestrator.processMissionClaim(userId, prog).catch((e) =>
          console.warn('[DashboardStore] RewardOrchestrator error:', e),
        );
      }

      const isDuplicate =
        prog?.duplicate ||
        prog?.alreadyCompleted ||
        prog?.already_completed ||
        prog?.message === 'Already completed';

      if (!isDuplicate && result.xpEarned > 0) {
        useHistoryStore.getState().addRecord({
          taskId: missionId,
          completedAt: new Date().toISOString(),
          type: 'compulsory',
          xpEarned: result.xpEarned,
        });
      }

      // Invalidate React Query caches to keep all screens synchronized
      try {
        queryClient.invalidateQueries({ queryKey: ['missions'] });
        queryClient.invalidateQueries({ queryKey: ['progress'] });
        queryClient.invalidateQueries({ queryKey: ['profile'] });
      } catch (err) {
        console.warn('[DashboardStore] QueryClient invalidation error:', err);
      }

      // Automatically refresh UI state to trigger the required live updates
      await get().refresh(true);
    } catch (e: any) {
      console.error('Failed to complete mission:', e);

      const errorMessage = e?.message || '';
      const isAlreadyCompleted =
        errorMessage.includes('Already completed') ||
        errorMessage.includes('not active') ||
        e?.code === 'ALREADY_COMPLETED';

      if (isAlreadyCompleted) {
        // Idempotent recovery: backend or service indicated mission was already completed.
        console.log('[DashboardStore] Mission was already completed, silently refreshing state.');
        try {
          queryClient.invalidateQueries({ queryKey: ['missions'] });
        } catch {}
        await get().refresh();
      } else {
        // Safe Rollback on error
        if (previousMissions) {
          set((s) => ({
            missionBoardData: s.missionBoardData
              ? { ...s.missionBoardData, missions: previousMissions }
              : s.missionBoardData,
          }));
        }

        if (e?.code === 'NOT_FOUND' || errorMessage.includes('not found')) {
          Alert.alert(
            'Mission Unavailable',
            'This mission is no longer available. Refreshing mission board.',
          );
          await get().refresh();
        } else {
          // Network or unexpected server error: show alert
          Alert.alert(
            'Mission Completion Failed',
            e?.message ||
              'Could not complete the mission. Please check your connection and try again.',
          );
        }
      }
    } finally {
      // Clear in-flight state to restore retry path if failed, or clean up if succeeded
      set((s) => {
        const next = { ...s.completingMissionIds };
        delete next[missionId];
        return {
          completingMissionIds: next,
          missionBoardData: s.missionBoardData
            ? {
                ...s.missionBoardData,
                missions: s.missionBoardData.missions.map((m) =>
                  m.id === missionId ? { ...m, isCompleting: false } : m,
                ),
              }
            : s.missionBoardData,
        };
      });
    }
  },

  updateMissionProgress: async (missionId, metadataUpdates, currentValue) => {
    const { session } = useAuthStore.getState();
    if (!session) return;

    // Optimistic update for instant UI feedback (crucial for Daily Workout checkboxes)
    set((state) => {
      if (!state.missionBoardData) return state;
      const newMissions = state.missionBoardData.missions.map((m) => {
        if (m.id === missionId) {
          return {
            ...m,
            metadata: { ...(m.metadata || {}), ...metadataUpdates },
            ...(currentValue !== undefined ? { currentProgress: currentValue } : {}),
          };
        }
        return m;
      });
      return {
        missionBoardData: {
          ...state.missionBoardData,
          missions: newMissions,
        },
      };
    });

    try {
      await services.missionCompletion.updateMissionProgress(
        missionId,
        metadataUpdates,
        currentValue,
      );
    } catch (err) {
      console.error('Failed to update mission progress:', err);
      // On failure, rollback by fetching true state
      await get().refresh();
    }
  },

  exitFocus: () => {
    set({ focusMissionId: null });
  },

  recoverStreak: async () => {
    const userId = useAuthStore.getState().user?.id;
    if (!userId) return;
    try {
      await repositories.streak.recoverStreak(userId);
      await get().refresh();
    } catch (e) {
      console.error('Failed to recover streak', e);
    }
  },

  forfeitStreak: async () => {
    const userId = useAuthStore.getState().user?.id;
    if (!userId) return;
    try {
      await repositories.streak.forfeitStreak(userId);
      await get().refresh();
    } catch (e) {
      console.error('Failed to forfeit streak', e);
    }
  },
}));
