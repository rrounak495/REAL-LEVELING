/**
 * apps/mobile/src/features/streak_engine/domain/services/StreakCalculationEngine.ts
 *
 * Single Authoritative Streak Calculation Engine for REAL LEVELING.
 *
 * Product Rules:
 * 1. A calendar day counts as a completed streak day ONLY when qualifying activity
 *    was completed on that local calendar day (persisted in rewards_history).
 * 2. Consecutive days are calculated backwards:
 *    - If today has a qualifying completion: streak = consecutive days ending today.
 *    - If today is NOT completed yet, but yesterday WAS: streak is preserved (pending today's completion).
 *    - If yesterday was NOT completed: streak is broken (= 0, or 1 once today is completed).
 * 3. Longest streak is the maximum sequence of consecutive days across user history.
 * 4. Multiple activities completed on the same date count as ONE streak day.
 * 5. Uses noon-based (12:00:00) date instantiation to avoid DST and timezone midnight shifts.
 */

export interface AuthoritativeStreakSummary {
  /** The current consecutive daily streak count (e.g. 5) */
  currentStreak: number;
  /** The all-time longest streak in days (e.g. 14) */
  longestStreak: number;
  /** Whether today has already been completed */
  isTodayCompleted: boolean;
  /** Whether yesterday was completed (streak preserved pending today) */
  isYesterdayCompleted: boolean;
  /** Status of the streak: 'active' | 'pending' | 'broken' */
  streakStatus: 'active' | 'pending' | 'broken';
  /** Most recent completed date 'YYYY-MM-DD', or null if no completions */
  lastCompletedDate: string | null;
  /** Total distinct completed days across all time */
  totalCompletedDays: number;
}

/**
 * Returns the previous calendar day string ('YYYY-MM-DD') for a given 'YYYY-MM-DD'.
 * Uses noon (12:00:00) to prevent daylight saving / midnight date drift.
 */
export function getPreviousDayString(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  const y = parts[0] ?? 2026;
  const m = (parts[1] ?? 1) - 1;
  const d = parts[2] ?? 1;
  const date = new Date(y, m, d - 1, 12, 0, 0);
  const pY = date.getFullYear();
  const pM = String(date.getMonth() + 1).padStart(2, '0');
  const pD = String(date.getDate()).padStart(2, '0');
  return `${pY}-${pM}-${pD}`;
}

/**
 * Returns the next calendar day string ('YYYY-MM-DD') for a given 'YYYY-MM-DD'.
 */
export function getNextDayString(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  const y = parts[0] ?? 2026;
  const m = (parts[1] ?? 1) - 1;
  const d = parts[2] ?? 1;
  const date = new Date(y, m, d + 1, 12, 0, 0);
  const nY = date.getFullYear();
  const nM = String(date.getMonth() + 1).padStart(2, '0');
  const nD = String(date.getDate()).padStart(2, '0');
  return `${nY}-${nM}-${nD}`;
}

/**
 * Formats a Date object to 'YYYY-MM-DD' in local time.
 */
export function formatLocalDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export class StreakCalculationEngine {
  /**
   * Formats today's local date as 'YYYY-MM-DD'.
   */
  static getTodayDateString(referenceDate: Date = new Date()): string {
    return formatLocalDate(referenceDate);
  }

  /**
   * Formats yesterday's local date as 'YYYY-MM-DD'.
   */
  static getYesterdayDateString(todayDateStr?: string): string {
    const today = todayDateStr || StreakCalculationEngine.getTodayDateString();
    return getPreviousDayString(today);
  }

  /**
   * Single Authoritative Streak Calculation.
   *
   * @param completedDates Array of 'YYYY-MM-DD' strings where qualifying tasks were completed.
   * @param todayDateStr Optional 'YYYY-MM-DD' string for today (defaults to local device date).
   * @param fallbackLastActiveDate Optional last active date from user_stats for continuity.
   * @param fallbackCurrentStreak Optional current streak from user_stats for continuity.
   */
  static calculateStreakFromDates(
    completedDates: string[] = [],
    todayDateStr?: string,
    fallbackLastActiveDate?: string | null,
    fallbackCurrentStreak: number = 0,
  ): AuthoritativeStreakSummary {
    const todayStr = todayDateStr || StreakCalculationEngine.getTodayDateString();
    const yesterdayStr = getPreviousDayString(todayStr);

    // Build unique, deduplicated date set
    const dateSet = new Set<string>();
    for (const d of completedDates) {
      if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.trim())) {
        dateSet.add(d.trim());
      }
    }

    // If fallback continuity exists from user_stats, incorporate it defensively
    if (fallbackCurrentStreak > 0 && fallbackLastActiveDate) {
      const trimmedLast = fallbackLastActiveDate.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedLast)) {
        let curr = trimmedLast;
        for (let i = 0; i < Math.min(fallbackCurrentStreak, 3650); i++) {
          dateSet.add(curr);
          curr = getPreviousDayString(curr);
        }
      }
    }

    const isTodayCompleted = dateSet.has(todayStr);
    const isYesterdayCompleted = dateSet.has(yesterdayStr);

    // Calculate current consecutive streak backwards
    let currentStreak = 0;
    if (isTodayCompleted) {
      // Streak count starts today and moves backwards
      let checkDate: string = todayStr;
      while (dateSet.has(checkDate)) {
        currentStreak++;
        checkDate = getPreviousDayString(checkDate);
      }
    } else if (isYesterdayCompleted) {
      // Today is pending, but yesterday was completed -> streak preserved!
      let checkDate: string = yesterdayStr;
      while (dateSet.has(checkDate)) {
        currentStreak++;
        checkDate = getPreviousDayString(checkDate);
      }
    } else {
      // Neither today nor yesterday was completed -> streak is 0
      currentStreak = 0;
    }

    // Calculate all-time longest streak
    const sortedDates = Array.from(dateSet).sort();
    let longestStreak = 0;
    let tempStreak = 0;
    let prevDate: string | null = null;

    for (const d of sortedDates) {
      if (prevDate === null) {
        tempStreak = 1;
      } else {
        const expectedNext = getNextDayString(prevDate);
        if (d === expectedNext) {
          tempStreak++;
        } else {
          tempStreak = 1;
        }
      }
      prevDate = d;
      if (tempStreak > longestStreak) {
        longestStreak = tempStreak;
      }
    }

    // Longest streak must be at least as large as current streak
    longestStreak = Math.max(longestStreak, currentStreak);

    // Streak status
    let streakStatus: 'active' | 'pending' | 'broken' = 'broken';
    if (currentStreak > 0) {
      streakStatus = isTodayCompleted ? 'active' : 'pending';
    }

    // Most recent completed date
    let lastCompletedDate: string | null = null;
    if (sortedDates.length > 0) {
      lastCompletedDate = sortedDates[sortedDates.length - 1] ?? null;
    }

    return {
      currentStreak,
      longestStreak,
      isTodayCompleted,
      isYesterdayCompleted,
      streakStatus,
      lastCompletedDate,
      totalCompletedDays: dateSet.size,
    };
  }
}
