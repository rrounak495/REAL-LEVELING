/**
 * apps/mobile/src/components/home/goal/streakCalendarUtils.ts
 *
 * Unified calendar date generation & weekday alignment utility for Streak Tracker.
 * Ensures consistent Sunday-first 7-column layout across both inline GoalProgress
 * and AnnualStreakHistoryModal.
 */

export const MONTH_NAMES = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
] as const;

export const MONTH_SHORT = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

export const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/**
 * 7 Weekday labels with Sunday first and Saturday last:
 * Sun (0) | Mon (1) | Tue (2) | Wed (3) | Thu (4) | Fri (5) | Sat (6)
 */
export const WEEKDAY_NAMES = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export interface CalendarDay {
  dayNumber: number;
  dateStr: string;
  isCompleted: boolean;
  isToday: boolean;
  isFuture: boolean;
  isMissed: boolean;
}

export interface MonthCalendarData {
  daysInMonth: number;
  firstDayWeekday: number;
  completedCount: number;
  percentComplete: number;
  /** Grouped into rows of exactly 7 columns (Sunday=0 to Saturday=6) */
  weeks: (CalendarDay | null)[][];
}

/**
 * Builds the authoritative completed date set, ensuring active streak continuity is covered.
 * Uses noon (12:00:00) instantiation to prevent midnight DST transitions from shifting dates,
 * and bounds loop execution defensively.
 */
export function buildCompletedDateSet(
  completedDates: string[] = [],
  currentStreak: number = 0,
  lastActiveDate: string | null = null,
): Set<string> {
  const set = new Set<string>(completedDates);

  // If there is an active streak ending on lastActiveDate, ensure those consecutive days are included
  if (currentStreak > 0 && lastActiveDate) {
    const cleanDate =
      typeof lastActiveDate === 'string' ? (lastActiveDate.split('T')[0] ?? '').trim() : '';
    const parts = cleanDate.split('-').map(Number);
    const y = parts[0];
    const m = parts[1];
    const d = parts[2];
    if (y && m && d) {
      // Set to noon (12:00:00) to protect against DST midnight shifts
      const lastDate = new Date(y, m - 1, d, 12, 0, 0);
      if (!isNaN(lastDate.getTime())) {
        // Defensive bound: streak history display does not need to compute beyond 10 years (3650 days)
        const safeStreak = Math.min(Math.max(0, currentStreak), 3650);
        for (let i = 0; i < safeStreak; i++) {
          const streakDay = new Date(lastDate);
          streakDay.setDate(lastDate.getDate() - i);
          const sY = streakDay.getFullYear();
          const sM = String(streakDay.getMonth() + 1).padStart(2, '0');
          const sD = String(streakDay.getDate()).padStart(2, '0');
          set.add(`${sY}-${sM}-${sD}`);
        }
      }
    }
  }

  return set;
}

/**
 * Generates calendar weeks with Sunday as column 0 and Saturday as column 6.
 * Guarantees every week has exactly 7 items, eliminating flexWrap overflow bugs.
 * Uses zero-padded ISO string comparisons (O(1)) for performance and zero heap allocations.
 */
export function generateMonthCalendarWeeks(
  year: number,
  month: number,
  completedDateSet: Set<string>,
  todayDateStr: string,
  _today?: Date,
): MonthCalendarData {
  // Days in month (handles 28, 29, 30, 31 days and leap years)
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // First day weekday (0 = Sunday, 1 = Monday, ..., 6 = Saturday)
  const firstDayWeekday = new Date(year, month, 1).getDay();

  // Leading empty slots for Sunday-first alignment
  const leadingEmpty: (CalendarDay | null)[] = Array.from({ length: firstDayWeekday }, () => null);

  // Days of the month
  const daysList: CalendarDay[] = [];
  let completedCount = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const y = year;
    const m = String(month + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;

    const isCompleted = completedDateSet.has(dateStr);
    if (isCompleted) completedCount++;

    const isToday = dateStr === todayDateStr;
    const isFuture = dateStr > todayDateStr;
    const isPast = dateStr < todayDateStr;
    const isMissed = isPast && !isCompleted;

    daysList.push({
      dayNumber: day,
      dateStr,
      isCompleted,
      isToday,
      isFuture,
      isMissed,
    });
  }

  // Trailing empty slots to complete the final 7-day row
  const totalFilled = firstDayWeekday + daysInMonth;
  const remainder = totalFilled % 7;
  const trailingCount = remainder === 0 ? 0 : 7 - remainder;
  const trailingEmpty: (CalendarDay | null)[] = Array.from({ length: trailingCount }, () => null);

  // Combine into a full slots array (length is always a multiple of 7)
  const allSlots = [...leadingEmpty, ...daysList, ...trailingEmpty];

  // Group into exact 7-day weeks
  const weeks: (CalendarDay | null)[][] = [];
  for (let i = 0; i < allSlots.length; i += 7) {
    weeks.push(allSlots.slice(i, i + 7));
  }

  const percentComplete = daysInMonth > 0 ? Math.round((completedCount / daysInMonth) * 100) : 0;

  return {
    daysInMonth,
    firstDayWeekday,
    completedCount,
    percentComplete,
    weeks,
  };
}
