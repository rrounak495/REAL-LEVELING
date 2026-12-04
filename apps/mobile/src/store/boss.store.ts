import { create } from 'zustand';
import { repositories } from '@/db/repositories';
import { supabase } from '@/lib/supabase';
import {
  type BossRow,
  type BossPhaseRow,
  type BossObjectiveRow,
  type BossParticipantWithProfile,
} from '@/types/boss.types';
import { type RealtimeChannel } from '@supabase/supabase-js';
import { useFeedStore } from './feed.store';
import { useSystemStore } from './system.store';
import { bossBattleService } from '@/services/BossBattleService';
import { type ActivitySubmission } from '@/services/DamageCalculationService';

export interface BossState {
  activeBosses: BossRow[];
  currentBoss: BossRow | null;
  currentBossPhases: BossPhaseRow[];
  currentBossObjectives: BossObjectiveRow[];
  leaderboard: BossParticipantWithProfile[];
  userParticipant: BossParticipantWithProfile | null;

  isLoading: boolean;
  error: string | null;

  // Realtime subscription channel
  bossSubscription: RealtimeChannel | null;

  fetchActiveBosses: () => Promise<void>;
  fetchBossDetails: (bossId: string, userId: string) => Promise<void>;
  subscribeToBoss: (bossId: string) => void;
  unsubscribeFromBoss: () => void;
  submitDamage: (userId: string, submission: ActivitySubmission) => Promise<boolean>;
}

let bossParticipantsDebounceTimer: ReturnType<typeof setTimeout> | null = null;

export const useBossStore = create<BossState>((set, get) => ({
  activeBosses: [],
  currentBoss: null,
  currentBossPhases: [],
  currentBossObjectives: [],
  leaderboard: [],
  userParticipant: null,
  isLoading: false,
  error: null,
  bossSubscription: null,

  fetchActiveBosses: async () => {
    set({ isLoading: true, error: null });
    const res = await repositories.boss.getActiveBosses();
    if (res.success) {
      set({ activeBosses: res.data, isLoading: false });
    } else {
      set({ error: (res.error as Error).message, isLoading: false });
    }
  },

  fetchBossDetails: async (bossId: string, userId: string) => {
    set({ isLoading: true, error: null });
    const [bossRes, phasesRes, objRes, participantsRes, userRes] = await Promise.all([
      repositories.boss.getBossDetails(bossId),
      repositories.boss.getBossPhases(bossId),
      repositories.boss.getBossObjectives(bossId),
      repositories.boss.getTopParticipants(bossId, 50),
      repositories.boss.getParticipant(bossId, userId),
    ]);

    if (bossRes.success) {
      set({
        currentBoss: bossRes.data,
        currentBossPhases: phasesRes.success ? phasesRes.data : [],
        currentBossObjectives: objRes.success ? objRes.data : [],
        leaderboard: participantsRes.success ? participantsRes.data : [],
        userParticipant: userRes.success ? userRes.data : null,
        isLoading: false,
      });
    } else {
      set({ error: 'Failed to fetch boss details', isLoading: false });
    }
  },

  subscribeToBoss: (bossId: string) => {
    const { bossSubscription } = get();
    if (bossSubscription) {
      get().unsubscribeFromBoss();
    }

    const channelName = `boss_${bossId}_${Math.random().toString(36).substring(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'bosses', filter: `id=eq.${bossId}` },
        (payload) => {
          const newBossData = payload.new as BossRow;
          const oldBossData = payload.old as BossRow;

          set({ currentBoss: newBossData });

          // Trigger boss defeat social post
          if (
            oldBossData &&
            oldBossData.status !== 'defeated' &&
            newBossData.status === 'defeated'
          ) {
            // In a real app we'd fetch the user ID that got the final hit or we'd just post a system message.
            // For now, if the current logged in user is viewing, we can post it on their behalf or use a system ID.
            const userId = get().userParticipant?.user_id;
            if (userId) {
              useFeedStore
                .getState()
                .createPost(
                  userId,
                  'boss',
                  `I helped defeat ${newBossData.name}!`,
                  newBossData.artwork_url,
                  'Victory',
                );

              useSystemStore.getState().enqueueMoment(
                userId,
                'boss_defeat',
                { bossName: newBossData.name },
                5, // Priority 5
              );
            }
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'boss_participants',
          filter: `boss_id=eq.${bossId}`,
        },
        () => {
          // Debounce participant leaderboard refreshes to coalesce rapid contribution updates
          if (bossParticipantsDebounceTimer) {
            clearTimeout(bossParticipantsDebounceTimer);
          }
          bossParticipantsDebounceTimer = setTimeout(async () => {
            bossParticipantsDebounceTimer = null;
            const res = await repositories.boss.getTopParticipants(bossId, 50);
            if (
              res.success &&
              get().currentBoss?.id === bossId &&
              get().bossSubscription === channel
            ) {
              set({ leaderboard: res.data });
            }
          }, 1000);
        },
      )
      .subscribe();

    set({ bossSubscription: channel });
  },

  unsubscribeFromBoss: () => {
    if (bossParticipantsDebounceTimer) {
      clearTimeout(bossParticipantsDebounceTimer);
      bossParticipantsDebounceTimer = null;
    }
    const { bossSubscription } = get();
    if (bossSubscription) {
      try {
        supabase.removeChannel(bossSubscription);
      } catch {
        // silent
      }
      set({ bossSubscription: null });
    }
  },

  submitDamage: async (userId: string, submission: ActivitySubmission) => {
    const { currentBoss, currentBossPhases } = get();
    if (!currentBoss) return false;

    set({ isLoading: true });

    // Fetch current daily total from actual user stats
    // Currently initializing at 0 until stats repo is integrated.
    const currentDailyTotal = 0;

    const result = await bossBattleService.submitDamage(
      currentBoss.id,
      userId,
      submission,
      currentDailyTotal,
      currentBoss.current_hp,
      currentBoss.total_hp,
      currentBossPhases,
    );

    if (result.success) {
      // The Realtime subscription will actually update the UI automatically,
      // but we can proactively refresh the user's personal stats
      const userRes = await repositories.boss.getParticipant(currentBoss.id, userId);
      set({
        userParticipant: userRes.success ? userRes.data : null,
        isLoading: false,
      });
      return true;
    } else {
      set({ error: (result.error as Error).message, isLoading: false });
      return false;
    }
  },
}));
