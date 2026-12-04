/**
 * src/store/progression.store.ts
 *
 * Core Progression Engine for the Fitness RPG.
 * Calculates XP, Levels, and Ranks locally, and syncs to Supabase.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { mmkvZustandStorage } from '@lib/storage';
import { repositories } from '@/db/repositories';
import { getCurrentUserId } from '@lib/supabase';

import { RankEngine } from '@/features/progression/engines/RankEngine';

import { LevelEngine } from '@/features/progression/engines/LevelEngine';

// ── Game Logic ──────────────────────────────────────────────────────────

export function getXpRequiredForNextLevel(level: number): number {
  return LevelEngine.calculateTotalXpRequiredForLevel(level + 1);
}

export function getRankForLevel(level: number): string {
  return RankEngine.getRankByLevel(level).title;
}

// ── Store Definition ────────────────────────────────────────────────────

interface ProgressionState {
  totalXp: number;
  currentLevel: number;
  currentRank: string; // This is now Tier (e.g. Bronze Leveler)
  globalRank: number;
  globalPercentile: number;
  coins: number;
  gems: number;
  diamonds: number;
  lastSyncedAt: number | null;
  isSyncing: boolean;
  needsSync: boolean;
}

interface ProgressionActions {
  gainXP: (amount: number) => void;
  fetchFromRemote: (explicitUserId?: string, force?: boolean) => Promise<void>;
  syncToRemote: () => Promise<void>;
  spendCurrency: (
    currency: 'COINS' | 'DIAMONDS',
    amount: number,
    reason: string,
    referenceId?: string,
  ) => Promise<boolean>;
  claimRankReward: (rankCode: string) => Promise<{ success: boolean; diamondsAwarded: number }>;
  reset: () => void;
}

type ProgressionStore = ProgressionState & ProgressionActions;

const INITIAL_STATE: ProgressionState = {
  totalXp: 0,
  currentLevel: 1,
  currentRank: 'Unranked',
  globalRank: 0,
  globalPercentile: 0,
  coins: 0,
  gems: 0,
  diamonds: 0,
  lastSyncedAt: null,
  isSyncing: false,
  needsSync: false,
};

let inFlightFetchPromise: Promise<void> | null = null;
let inFlightFetchUserId: string | null = null;
let progressionFetchVersion = 0;

export const useProgressionStore = create<ProgressionStore>()(
  persist(
    immer((set, get) => ({
      ...INITIAL_STATE,

      gainXP: () => {
        console.warn(
          '[ProgressionStore] gainXP is deprecated. Use ProgressionService.grantXp() instead to ensure secure, idempotent RPC calls.',
        );
      },

      fetchFromRemote: async (explicitUserId?: string, force = false) => {
        const userId = explicitUserId || (await getCurrentUserId());
        if (!userId) return;

        if (!force && inFlightFetchPromise && inFlightFetchUserId === userId) {
          return inFlightFetchPromise;
        }

        const captureVersion = ++progressionFetchVersion;
        inFlightFetchUserId = userId;
        const currentPromise = (async () => {
          set({ isSyncing: true });
          try {
            const [res, rankRes] = await Promise.all([
              repositories.progression.getProgression(userId),
              repositories.progression.getUserGlobalRank(userId),
            ]);

            // Drop stale responses if a newer fetch or sign-out reset superseded this request
            if (captureVersion !== progressionFetchVersion) return;

            if (res.success && res.data) {
              const derivedLevel = LevelEngine.calculateLevelFromXp(res.data.total_xp);
              const authoritativeLevel = Math.max(res.data.current_level ?? 1, derivedLevel);
              const rawDiamonds = (res.data as any).diamonds ?? 0;
              set((state) => {
                state.totalXp = res.data.total_xp;
                state.currentLevel = authoritativeLevel;
                state.coins = res.data.coins;
                state.gems = res.data.gems ?? 0;
                state.diamonds = rawDiamonds;
                state.needsSync = false;
                state.lastSyncedAt = Date.now();
              });
            }
            if (rankRes.success && rankRes.data) {
              set((state) => {
                state.currentRank = rankRes.data.rank_name || rankRes.data.tier;
                state.globalRank = rankRes.data.rank;
                state.globalPercentile = rankRes.data.percentile;
              });
            }
          } catch (error) {
            console.error('[ProgressionStore] Fetch failed:', error);
          } finally {
            if (captureVersion === progressionFetchVersion) {
              set({ isSyncing: false });
            }
          }
        })().finally(() => {
          if (inFlightFetchPromise === currentPromise) {
            inFlightFetchPromise = null;
            inFlightFetchUserId = null;
          }
        });

        inFlightFetchPromise = currentPromise;
        return currentPromise;
      },

      syncToRemote: async () => {
        const { needsSync } = get();
        if (!needsSync) return;

        const userId = await getCurrentUserId();
        if (!userId) return;

        set({ isSyncing: true });
        try {
          const getRes = await repositories.progression.getProgression(userId);
          if (!getRes.success) {
            await repositories.progression.initializeProgression(userId);
          }

          // total_xp, current_level, current_rank, coins, and gems are strictly managed by RPC now

          set((state) => {
            state.needsSync = false;
            state.lastSyncedAt = Date.now();
          });
        } catch (error) {
          console.error('[ProgressionStore] Sync failed:', error);
        } finally {
          set({ isSyncing: false });
        }
      },

      spendCurrency: async (currency, amount, reason, referenceId) => {
        const userId = await getCurrentUserId();
        if (!userId) return false;

        const currentProgression = get();
        if (currency === 'COINS' && currentProgression.coins < amount) {
          console.warn('[ProgressionStore] Insufficient Coins for spend:', {
            available: currentProgression.coins,
            required: amount,
          });
          return false;
        }
        if (currency === 'DIAMONDS' && currentProgression.diamonds < amount) {
          console.warn('[ProgressionStore] Insufficient Diamonds for spend:', {
            available: currentProgression.diamonds,
            required: amount,
          });
          return false;
        }

        try {
          const res = await repositories.progression.spendCurrency(
            userId,
            currency,
            amount,
            reason,
            referenceId,
          );

          if (res.success && res.data) {
            set((state) => {
              if (res.data.new_coins !== undefined) state.coins = res.data.new_coins;
              if (res.data.new_diamonds !== undefined) state.diamonds = res.data.new_diamonds;
              state.lastSyncedAt = Date.now();
            });
            return true;
          }
          return false;
        } catch (error) {
          console.error('[ProgressionStore] Spend currency failed:', error);
          return false;
        }
      },

      claimRankReward: async (rankCode: string) => {
        const userId = await getCurrentUserId();
        if (!userId) return { success: false, diamondsAwarded: 0 };

        try {
          const res = await repositories.progression.claimRankReward(userId, rankCode);
          if (res.success && res.data) {
            const diamondsAwarded = res.data.diamonds_awarded ?? 0;
            if (res.data.new_diamonds !== undefined) {
              set((state) => {
                state.diamonds = res.data.new_diamonds!;
                state.lastSyncedAt = Date.now();
              });
            }
            return { success: true, diamondsAwarded };
          }
          return { success: false, diamondsAwarded: 0 };
        } catch (error) {
          console.error('[ProgressionStore] Claim rank reward failed:', error);
          return { success: false, diamondsAwarded: 0 };
        }
      },

      reset: () => {
        progressionFetchVersion++;
        inFlightFetchPromise = null;
        inFlightFetchUserId = null;
        set(() => ({ ...INITIAL_STATE }));
      },
    })),
    {
      name: 'progression-store',
      storage: createJSONStorage(() => mmkvZustandStorage),
      // Don't persist sync state flags
      partialize: (state) => ({
        totalXp: state.totalXp,
        currentLevel: state.currentLevel,
        currentRank: state.currentRank,
        coins: state.coins,
        gems: state.gems,
        diamonds: state.diamonds,
        lastSyncedAt: state.lastSyncedAt,
      }),
    },
  ),
);
