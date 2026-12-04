/**
 * src/store/onboarding.store.ts
 *
 * Zustand store for the onboarding flow.
 * Tracks all selections made during onboarding (username, selected goals,
 * selected skills) before they are committed to Supabase at the final step.
 *
 * Persisted to MMKV so users can resume onboarding after backgrounding the app.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type { Href } from 'expo-router';
import { mmkvZustandStorage } from '@lib/storage';

/** Predefined goal categories the user can select during onboarding */
export interface OnboardingGoal {
  id: string;
  label: string;
  description: string;
  icon: string;
  statFocus: 'str' | 'int' | 'vit' | 'wis' | 'cha';
}

export const ONBOARDING_GOALS: OnboardingGoal[] = [
  {
    id: 'weight_loss',
    label: 'Weight Loss',
    description: 'Burn calories, lose fat, and lean out with intense cardio and circuits.',
    icon: '🔥',
    statFocus: 'vit',
  },
  {
    id: 'muscle_gain',
    label: 'Muscle Gain',
    description: 'Build raw strength, increase muscle mass, and lift heavier weights.',
    icon: '💪',
    statFocus: 'str',
  },
  {
    id: 'general_fitness',
    label: 'General Fitness',
    description: 'A balanced approach to overall health, mobility, and discipline.',
    icon: '🧘',
    statFocus: 'wis',
  },
];

export type OnboardingGoalId = 'weight_loss' | 'muscle_gain' | 'general_fitness' | 'deep_work';

// ── State Shape ───────────────────────────────────────────────────────────
interface OnboardingState {
  username: string;
  displayName: string;
  selectedGoals: OnboardingGoalId[];
  fitnessGoal: 'weight_loss' | 'muscle_gain' | 'general_fitness' | null;
  fitnessExperience: 'beginner' | 'intermediate' | 'experienced' | null;
  trainingLocation: 'home' | 'gym' | 'both' | null;
  availableDailyTime: 15 | 30 | 45 | 60 | null;
  selectedSkillIds: string[];
  notificationsGranted: boolean;
  gender: 'male' | 'female' | null;
  discoverCompleted: boolean;
}

interface OnboardingActions {
  setUsername: (username: string) => void;
  setDisplayName: (name: string) => void;
  toggleGoal: (goalId: OnboardingGoalId) => void;
  setSelectedGoals: (goals: OnboardingGoalId[]) => void;
  setFitnessGoal: (goal: 'weight_loss' | 'muscle_gain' | 'general_fitness' | null) => void;
  setFitnessExperience: (exp: 'beginner' | 'intermediate' | 'experienced') => void;
  setTrainingLocation: (loc: 'home' | 'gym' | 'both') => void;
  setAvailableDailyTime: (time: 15 | 30 | 45 | 60) => void;
  toggleSkill: (skillId: string) => void;
  setNotificationsGranted: (granted: boolean) => void;
  setGender: (gender: 'male' | 'female') => void;
  setDiscoverCompleted: (completed: boolean) => void;
  reset: () => void;
}

type OnboardingStore = OnboardingState & OnboardingActions;

const INITIAL_STATE: OnboardingState = {
  username: '',
  displayName: '',
  selectedGoals: [],
  fitnessGoal: null,
  fitnessExperience: null,
  trainingLocation: null,
  availableDailyTime: null,
  selectedSkillIds: [],
  notificationsGranted: false,
  gender: null,
  discoverCompleted: false,
};

export const useOnboardingStore = create<OnboardingStore>()(
  persist(
    immer((set) => ({
      ...INITIAL_STATE,

      setUsername: (username) => {
        set((state) => {
          state.username = username;
        });
      },

      setDisplayName: (displayName) => {
        set((state) => {
          state.displayName = displayName;
        });
      },

      toggleGoal: (goalId) => {
        set((state) => {
          if (!state.selectedGoals) {
            state.selectedGoals = [];
          }
          const idx = state.selectedGoals.indexOf(goalId);
          if (idx === -1) {
            if (state.selectedGoals.length < 3) {
              state.selectedGoals.push(goalId);
            }
          } else {
            state.selectedGoals.splice(idx, 1);
          }

          // Maintain backwards-compatible fitnessGoal
          const primaryFitness = state.selectedGoals.find((g) => g !== 'deep_work') as
            'weight_loss' | 'muscle_gain' | 'general_fitness';
          state.fitnessGoal =
            primaryFitness ||
            (state.selectedGoals.includes('deep_work') ? 'general_fitness' : null);
        });
      },

      setSelectedGoals: (goals) => {
        set((state) => {
          state.selectedGoals = goals.slice(0, 3);
          const primaryFitness = state.selectedGoals.find((g) => g !== 'deep_work') as
            'weight_loss' | 'muscle_gain' | 'general_fitness';
          state.fitnessGoal =
            primaryFitness ||
            (state.selectedGoals.includes('deep_work') ? 'general_fitness' : null);
        });
      },

      setFitnessGoal: (goal) => {
        set((state) => {
          state.fitnessGoal = goal;
        });
      },

      setFitnessExperience: (exp) => {
        set((state) => {
          state.fitnessExperience = exp;
        });
      },

      setTrainingLocation: (loc) => {
        set((state) => {
          state.trainingLocation = loc;
        });
      },

      setAvailableDailyTime: (time) => {
        set((state) => {
          state.availableDailyTime = time;
        });
      },

      toggleSkill: (skillId) => {
        set((state) => {
          const idx = state.selectedSkillIds.indexOf(skillId);
          if (idx === -1) {
            // Max 5 initial skills
            if (state.selectedSkillIds.length < 5) {
              state.selectedSkillIds.push(skillId);
            }
          } else {
            state.selectedSkillIds.splice(idx, 1);
          }
        });
      },

      setNotificationsGranted: (granted) => {
        set((state) => {
          state.notificationsGranted = granted;
        });
      },

      setGender: (gender) => {
        set((state) => {
          state.gender = gender;
        });
      },

      setDiscoverCompleted: (completed) => {
        set((state) => {
          state.discoverCompleted = completed;
        });
      },

      reset: () => {
        set(() => ({ ...INITIAL_STATE }));
      },
    })),
    {
      name: 'onboarding-store',
      storage: createJSONStorage(() => mmkvZustandStorage),
    },
  ),
);

/**
 * Calculates the exact resume screen in the onboarding flow based on existing saved state.
 * If no state is set (or fresh launch), starts at Step 1: Username selection.
 */
export function getResumeOnboardingRoute(state: OnboardingState): Href {
  if (!state.username || state.username.trim().length < 3) {
    return '/(onboarding)/username';
  }
  if (!state.gender) {
    return '/(onboarding)/avatar';
  }
  const hasValidGoals =
    (Array.isArray(state.selectedGoals) && state.selectedGoals.length >= 2) ||
    Boolean(state.fitnessGoal);
  if (!hasValidGoals) {
    return '/(onboarding)/goals';
  }
  if (!state.fitnessExperience) {
    return '/(onboarding)/experience';
  }
  if (!state.discoverCompleted) {
    return '/(onboarding)/discover';
  }
  return '/(onboarding)/permissions';
}
