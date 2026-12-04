import { create } from 'zustand';

export type RewardEventType = 'XP' | 'LEVEL_UP';

export interface BaseRewardEvent {
  id: string;
  type: RewardEventType;
  title: string;
  priority: number;
  timestamp: string;
}

export interface XpRewardEvent extends BaseRewardEvent {
  type: 'XP';
  payload: {
    amount: number;
  };
}

export interface LevelUpRewardEvent extends BaseRewardEvent {
  type: 'LEVEL_UP';
  payload: {
    oldLevel: number;
    newLevel: number;
    overflowXp: number;
  };
}

export type AnyRewardEvent = XpRewardEvent | LevelUpRewardEvent;

interface RewardState {
  queue: AnyRewardEvent[];
  isAnimating: boolean;

  enqueueReward: (event: Omit<AnyRewardEvent, 'id' | 'timestamp'>) => void;
  shiftReward: () => void;
  setAnimating: (status: boolean) => void;
}

export const useRewardStore = create<RewardState>((set) => ({
  queue: [],
  isAnimating: false,

  enqueueReward: (eventInput) => {
    const newEvent: AnyRewardEvent = {
      ...eventInput,
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toISOString(),
    } as AnyRewardEvent;

    set((state) => {
      const active = state.queue[0];
      if (!active) {
        return { queue: [newEvent] };
      }

      // Keep active head pinned at index 0, sort only pending events to prevent mid-flight displacement
      const pending = state.queue.slice(1);
      const sortedPending = [...pending, newEvent].sort((a, b) => b.priority - a.priority);

      return { queue: [active, ...sortedPending] };
    });
  },

  shiftReward: () => {
    set((state) => {
      const remaining = state.queue.slice(1);
      return {
        queue: remaining,
        // Keep isAnimating true if items remain in queue to eliminate 1-frame unmount flash
        isAnimating: remaining.length > 0,
      };
    });
  },

  setAnimating: (status: boolean) => {
    set({ isAnimating: status });
  },
}));
