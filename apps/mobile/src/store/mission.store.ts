/**
 * src/store/mission.store.ts
 *
 * Compatibility shim for components that import `useMissionStore`.
 * The real mission state is managed by `dashboard.store.ts`.
 * This shim maps dashboard data to the expected mission store interface.
 */
import { useDashboardStore } from './dashboard.store';

export interface MissionRow {
  id: string;
  title: string;
  is_completed: boolean;
  xp_reward: number;
  [key: string]: any;
}

export interface MissionStoreState {
  dailyMissions: MissionRow[];
  initialize: () => Promise<void>;
  fetchData: () => Promise<void>;
}

/** Thin wrapper that maps dashboard actions to the expected mission store interface. */
export function useMissionStore(): MissionStoreState {
  const { missionBoardData, initialize, refresh } = useDashboardStore();

  // Map MissionBoardData missions to MissionRow-compatible objects
  const dailyMissions: MissionRow[] = (missionBoardData?.missions ?? []).map((m) => ({
    id: m.id,
    title: m.title,
    is_completed: m.status === 'completed',
    xp_reward: m.reward.xp,
    description: m.description ?? null,
    status: m.status,
    difficulty: m.difficulty,
  }));

  return {
    dailyMissions,
    initialize,
    fetchData: refresh,
  };
}
