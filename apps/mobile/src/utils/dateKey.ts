/**
 * dateKey.ts — Local Timezone Date Key and Day Rollover Utilities
 *
 * Ensures accurate day boundaries across device restarts, foreground transitions,
 * and background midnight crossings.
 */

/**
 * Returns a calendar date key formatted strictly as "YYYY-MM-DD" for the user's
 * device local timezone (or an optional explicit IANA timezone like "Asia/Kolkata").
 */
export function getLocalDayKey(date: Date = new Date(), timezone?: string): string {
  if (timezone && timezone.trim().length > 0) {
    try {
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone.trim(),
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      return formatter.format(date);
    } catch {
      // Fallback to local system time if invalid timezone string is passed
    }
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Determines whether a given date is a weekday (Monday = 1 through Friday = 5).
 * Saturday (6) and Sunday (0) return false.
 */
export function isWeekday(date: Date = new Date(), timezone?: string): boolean {
  if (timezone && timezone.trim().length > 0) {
    try {
      const dayName = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone.trim(),
        weekday: 'short',
      }).format(date);
      return dayName !== 'Sat' && dayName !== 'Sun';
    } catch {
      // Fallback to local system time
    }
  }

  const day = date.getDay();
  return day !== 0 && day !== 6;
}

/**
 * Calculates milliseconds remaining until the next local midnight (00:00:01)
 * to schedule proactive in-app query invalidations and state rollovers.
 */
export function getMsUntilNextMidnight(date: Date = new Date()): number {
  const nextMidnight = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + 1,
    0,
    0,
    1,
    0,
  );
  return Math.max(1000, nextMidnight.getTime() - date.getTime());
}

const SHORT_MONTHS = [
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

export function isValidDateKey(value?: string | null): value is string {
  if (!value || typeof value !== 'string') return false;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(year, month - 1, day);
  return check.getFullYear() === year && check.getMonth() === month - 1 && check.getDate() === day;
}

/**
 * Parses a local "YYYY-MM-DD" string without UTC midnight shifting.
 */
export function parseLocalDayKey(dateKey: string, hour = 0, minute = 0): Date {
  const match = dateKey.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    const fallback = new Date();
    fallback.setHours(hour, minute, 0, 0);
    return fallback;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day, hour, minute, 0, 0);
}

/**
 * Formats a "YYYY-MM-DD" date key cleanly as e.g. "5 Dec" for chip/card labels.
 */
export function formatShortDateLabel(dateKey?: string | null): string {
  if (!isValidDateKey(dateKey)) return '';
  const d = parseLocalDayKey(dateKey);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()] ?? ''}`.trim();
}

export function compareDayKeys(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}
