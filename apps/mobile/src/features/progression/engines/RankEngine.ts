/**
 * src/features/progression/engines/RankEngine.ts
 *
 * Defines the Rank thresholds and logic for Real Leveling.
 * Centralized source of truth strictly aligned with Reference Image 2 (R0 to R8).
 */

export enum RankCode {
  R0 = 'R0',
  R1 = 'R1',
  R2 = 'R2',
  R3 = 'R3',
  R4 = 'R4',
  R5 = 'R5',
  R6 = 'R6',
  R7 = 'R7',
  R8 = 'R8',
}

export enum RankTitle {
  UNSTARTED = 'UNSTARTED',
  STARTER = 'STARTER',
  BUILDER = 'BUILDER',
  GRINDER = 'GRINDER',
  ACHIEVER = 'ACHIEVER',
  ADVANCED = 'ADVANCED',
  ELITE = 'ELITE',
  MASTER = 'MASTER',
  LEGEND = 'LEGEND',
}

export interface RankTier {
  code: RankCode;
  title: RankTitle;
  name: string;
  minLevel: number;
  maxLevel: number | null;
  levelRangeLabel: string;
  color: string;
  badgeBorder: string;
  badgeGlow: string;
  badgeBg: string;
  accent: string;
}

export const RANK_TIERS: readonly RankTier[] = [
  {
    code: RankCode.R8,
    title: RankTitle.LEGEND,
    name: 'Legend',
    minLevel: 151,
    maxLevel: null,
    levelRangeLabel: 'Level 151+',
    color: '#D946EF',
    badgeBorder: '#9333EA',
    badgeGlow: 'rgba(217, 70, 239, 0.45)',
    badgeBg: 'rgba(217, 70, 239, 0.15)',
    accent: '#F0ABFC',
  },
  {
    code: RankCode.R7,
    title: RankTitle.MASTER,
    name: 'Master',
    minLevel: 106,
    maxLevel: 150,
    levelRangeLabel: 'Levels 106 – 150',
    color: '#FBBF24',
    badgeBorder: '#D97706',
    badgeGlow: 'rgba(245, 158, 11, 0.45)',
    badgeBg: 'rgba(245, 158, 11, 0.15)',
    accent: '#FDE047',
  },
  {
    code: RankCode.R6,
    title: RankTitle.ELITE,
    name: 'Elite',
    minLevel: 76,
    maxLevel: 105,
    levelRangeLabel: 'Levels 76 – 105',
    color: '#38BDF8',
    badgeBorder: '#0284C7',
    badgeGlow: 'rgba(56, 189, 248, 0.45)',
    badgeBg: 'rgba(56, 189, 248, 0.15)',
    accent: '#7DD3FC',
  },
  {
    code: RankCode.R5,
    title: RankTitle.ADVANCED,
    name: 'Advanced',
    minLevel: 51,
    maxLevel: 75,
    levelRangeLabel: 'Levels 51 – 75',
    color: '#34D399',
    badgeBorder: '#059669',
    badgeGlow: 'rgba(16, 185, 129, 0.45)',
    badgeBg: 'rgba(16, 185, 129, 0.15)',
    accent: '#6EE7B7',
  },
  {
    code: RankCode.R4,
    title: RankTitle.ACHIEVER,
    name: 'Achiever',
    minLevel: 31,
    maxLevel: 50,
    levelRangeLabel: 'Levels 31 – 50',
    color: '#FB923C',
    badgeBorder: '#EA580C',
    badgeGlow: 'rgba(234, 88, 12, 0.45)',
    badgeBg: 'rgba(234, 88, 12, 0.15)',
    accent: '#FDBA74',
  },
  {
    code: RankCode.R3,
    title: RankTitle.GRINDER,
    name: 'Grinder',
    minLevel: 16,
    maxLevel: 30,
    levelRangeLabel: 'Levels 16 – 30',
    color: '#F43F5E',
    badgeBorder: '#E11D48',
    badgeGlow: 'rgba(244, 63, 94, 0.45)',
    badgeBg: 'rgba(244, 63, 94, 0.15)',
    accent: '#FDA4AF',
  },
  {
    code: RankCode.R2,
    title: RankTitle.BUILDER,
    name: 'Builder',
    minLevel: 6,
    maxLevel: 15,
    levelRangeLabel: 'Levels 6 – 15',
    color: '#38BDF8',
    badgeBorder: '#0284C7',
    badgeGlow: 'rgba(56, 189, 248, 0.45)',
    badgeBg: 'rgba(56, 189, 248, 0.15)',
    accent: '#7DD3FC',
  },
  {
    code: RankCode.R1,
    title: RankTitle.STARTER,
    name: 'Starter',
    minLevel: 1,
    maxLevel: 5,
    levelRangeLabel: 'Levels 1 – 5',
    color: '#C084FC',
    badgeBorder: '#C084FC',
    badgeGlow: 'rgba(192, 132, 252, 0.45)',
    badgeBg: 'rgba(192, 132, 252, 0.15)',
    accent: '#E9D5FF',
  },
  {
    code: RankCode.R0,
    title: RankTitle.UNSTARTED,
    name: 'Unstarted',
    minLevel: 0,
    maxLevel: 0,
    levelRangeLabel: 'Level 0',
    color: '#94A3B8',
    badgeBorder: '#64748B',
    badgeGlow: 'rgba(100, 116, 139, 0.3)',
    badgeBg: 'rgba(100, 116, 139, 0.15)',
    accent: '#CBD5E1',
  },
];

// Preserved for backwards compatibility with existing codebase
export enum Rank {
  UNRANKED = 'Unranked',
  R0 = 'R0',
  R1 = 'R1',
  R2 = 'R2',
  R3 = 'R3',
  R4 = 'R4',
  R5 = 'R5',
  R6 = 'R6',
  R7 = 'R7',
  R8 = 'R8',
  E_RANK = 'E Rank',
  D_RANK = 'D Rank',
  C_RANK = 'C Rank',
  B_RANK = 'B Rank',
  A_RANK = 'A Rank',
  S_RANK = 'S Rank',
  SS_RANK = 'SS Rank',
  SSS_RANK = 'SSS Rank',
  NATIONAL_RANK = 'National Rank',
  SOVEREIGN = 'Sovereign',
}

export class RankEngine {
  /**
   * Returns the exact RankTier matching the canonical rank progression for a given player level.
   * R0 (Level 0) through R8 (Level 151+).
   */
  static getRankByLevel(level: number): RankTier {
    const safeLevel = typeof level === 'number' && !isNaN(level) ? Math.floor(level) : 0;
    if (safeLevel <= 0) {
      return RANK_TIERS[RANK_TIERS.length - 1]!; // R0 UNSTARTED
    }
    for (const tier of RANK_TIERS) {
      if (safeLevel >= tier.minLevel) {
        return tier;
      }
    }
    return RANK_TIERS[RANK_TIERS.length - 1]!; // R0 UNSTARTED fallback
  }

  /**
   * Returns RankTier by its code (e.g. 'R1', 'R7').
   */
  static getRankByCode(code: string): RankTier {
    const tier = RANK_TIERS.find((t) => t.code === code || t.title === code);
    return tier || RANK_TIERS[RANK_TIERS.length - 1]!;
  }

  /**
   * Backwards-compatible calculateRank returning Rank enum.
   */
  static calculateRank(level: number): Rank {
    const tier = this.getRankByLevel(level);
    return tier.code as unknown as Rank;
  }

  /**
   * Returns the minimum level required for a specific rank.
   */
  static getMinLevelForRank(rank: Rank | string): number {
    const tier = RANK_TIERS.find((t) => t.code === rank || t.title === rank);
    return tier ? tier.minLevel : 0;
  }

  /**
   * Formats a rank title into Title Case (e.g. 'STARTER' -> 'Starter').
   */
  static formatRankTitle(title: string): string {
    if (!title) return '';
    return title.charAt(0).toUpperCase() + title.slice(1).toLowerCase();
  }

  /**
   * Returns canonical display string combining code and title: e.g. 'R1 Starter', 'R3 Grinder'.
   */
  static getRankDisplayString(tier: RankTier): string {
    const name = tier.name || this.formatRankTitle(tier.title);
    return `${tier.code} ${name}`;
  }
}
