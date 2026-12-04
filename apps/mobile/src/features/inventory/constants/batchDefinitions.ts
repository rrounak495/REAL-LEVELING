import { RankCode } from '@/features/progression/engines/RankEngine';

export interface BatchDefinition {
  batchNumber: number;
  code: RankCode;
  title: string;
  levelRangeLabel: string;
  color: string;
  badgeBorder: string;
  minLevel: number;
  maxLevel: number | null;
  diamondReward: number;
}

export const RANK_BATCHES: readonly BatchDefinition[] = [
  {
    batchNumber: 1,
    code: RankCode.R1,
    title: 'Starter',
    levelRangeLabel: 'Levels 1 – 5',
    color: '#C084FC',
    badgeBorder: '#C084FC',
    minLevel: 1,
    maxLevel: 5,
    diamondReward: 5,
  },
  {
    batchNumber: 2,
    code: RankCode.R2,
    title: 'Builder',
    levelRangeLabel: 'Levels 6 – 15',
    color: '#38BDF8',
    badgeBorder: '#0284C7',
    minLevel: 6,
    maxLevel: 15,
    diamondReward: 5,
  },
  {
    batchNumber: 3,
    code: RankCode.R3,
    title: 'Grinder',
    levelRangeLabel: 'Levels 16 – 30',
    color: '#F43F5E',
    badgeBorder: '#E11D48',
    minLevel: 16,
    maxLevel: 30,
    diamondReward: 5,
  },
  {
    batchNumber: 4,
    code: RankCode.R4,
    title: 'Achiever',
    levelRangeLabel: 'Levels 31 – 50',
    color: '#FB923C',
    badgeBorder: '#EA580C',
    minLevel: 31,
    maxLevel: 50,
    diamondReward: 5,
  },
  {
    batchNumber: 5,
    code: RankCode.R5,
    title: 'Advanced',
    levelRangeLabel: 'Levels 51 – 75',
    color: '#34D399',
    badgeBorder: '#059669',
    minLevel: 51,
    maxLevel: 75,
    diamondReward: 5,
  },
  {
    batchNumber: 6,
    code: RankCode.R6,
    title: 'Elite',
    levelRangeLabel: 'Levels 76 – 105',
    color: '#38BDF8',
    badgeBorder: '#0284C7',
    minLevel: 76,
    maxLevel: 105,
    diamondReward: 5,
  },
  {
    batchNumber: 7,
    code: RankCode.R7,
    title: 'Master',
    levelRangeLabel: 'Levels 106 – 150',
    color: '#FBBF24',
    badgeBorder: '#D97706',
    minLevel: 106,
    maxLevel: 150,
    diamondReward: 5,
  },
  {
    batchNumber: 8,
    code: RankCode.R8,
    title: 'Legend',
    levelRangeLabel: 'Level 151+',
    color: '#D946EF',
    badgeBorder: '#9333EA',
    minLevel: 151,
    maxLevel: null,
    diamondReward: 5,
  },
] as const;

/**
 * Returns the active batch for a given user level.
 */
export function getBatchForLevel(level: number): BatchDefinition {
  const safeLevel = Math.max(1, Math.floor(level));
  for (let i = RANK_BATCHES.length - 1; i >= 0; i--) {
    const batch = RANK_BATCHES[i]!;
    if (safeLevel >= batch.minLevel) {
      return batch;
    }
  }
  return RANK_BATCHES[0]!;
}

/**
 * Returns the next upcoming batch if one exists.
 */
export function getNextBatchForLevel(level: number): BatchDefinition | null {
  const currentBatch = getBatchForLevel(level);
  const idx = RANK_BATCHES.findIndex((b) => b.batchNumber === currentBatch.batchNumber);
  if (idx >= 0 && idx < RANK_BATCHES.length - 1) {
    return RANK_BATCHES[idx + 1]!;
  }
  return null;
}
