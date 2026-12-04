import { type TaskRepeat, type TaskTimeSlot } from '@/types/task.types';
import { isValidDateKey, parseLocalDayKey } from '@/utils/dateKey';

export interface TaskTimeInput {
  timeSlot?: TaskTimeSlot | string;
  customTime?: string | undefined;
  repeat?: TaskRepeat | string;
  scheduledDate?: string | undefined;
}

export interface ResolvedTaskReminder {
  hour: number;
  minute: number;
  date: Date;
}

export interface ParsedTimeDetails {
  hour: number; // 0 - 23
  minute: number; // 0 - 59
  hour12: number; // 1 - 12
  period: 'AM' | 'PM';
}

const DEFAULT_SLOT_HOURS: Record<string, { hour: number; minute: number }> = {
  morning: { hour: 8, minute: 0 },
  afternoon: { hour: 13, minute: 0 },
  evening: { hour: 19, minute: 0 },
};

/**
 * Converts 12-hour values (hour: 1-12, minute: 0-59, period: 'AM' | 'PM')
 * into a canonical 24-hour storage string strictly formatted as "HH:mm" (e.g. "00:00", "14:30").
 */
export function toCanonical24HourTime(hour12: number, minute: number, period: 'AM' | 'PM'): string {
  let normalizedHour = Math.max(1, Math.min(12, hour12));
  const normalizedMinute = Math.max(0, Math.min(59, minute));

  let hour24: number;
  if (period === 'AM') {
    hour24 = normalizedHour === 12 ? 0 : normalizedHour;
  } else {
    hour24 = normalizedHour === 12 ? 12 : normalizedHour + 12;
  }

  const hStr = String(hour24).padStart(2, '0');
  const mStr = String(normalizedMinute).padStart(2, '0');
  return `${hStr}:${mStr}`;
}

/**
 * Parses any time string (canonical 24-hour "HH:mm", 12-hour "hh:mm AM/PM", or localized string)
 * into a structured ParsedTimeDetails object.
 */
export function parseCanonical24HourTime(timeStr?: string | null): ParsedTimeDetails {
  if (!timeStr || typeof timeStr !== 'string') {
    return { hour: 8, minute: 0, hour12: 8, period: 'AM' };
  }

  // Normalize string: replace non-breaking spaces (\u00A0, \u202F) and trim
  const clean = timeStr.replace(/[\u00A0\u202F\s]+/g, ' ').trim();

  // Match 12-hour format with AM/PM (e.g. "12:30 AM", "2:15 pm", "08:00PM")
  const ampmMatch = clean.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (ampmMatch && ampmMatch[1] && ampmMatch[2] && ampmMatch[3]) {
    const rawHour = parseInt(ampmMatch[1], 10);
    const minute = Math.max(0, Math.min(59, parseInt(ampmMatch[2], 10)));
    const period: 'AM' | 'PM' = ampmMatch[3].toUpperCase() === 'PM' ? 'PM' : 'AM';

    let hour24: number;
    let hour12: number;

    if (rawHour === 12 || rawHour === 0) {
      hour12 = 12;
      hour24 = period === 'AM' ? 0 : 12;
    } else if (rawHour > 12) {
      // Malformed input like "14:30 PM"
      hour24 = rawHour % 24;
      hour12 = hour24 % 12 || 12;
    } else {
      hour12 = rawHour;
      hour24 = period === 'AM' ? hour12 : hour12 + 12;
    }

    return { hour: hour24, minute, hour12, period };
  }

  // Match 24-hour format (e.g. "00:00", "14:30", "23:59")
  const match24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (match24 && match24[1] && match24[2]) {
    const rawHour = parseInt(match24[1], 10);
    const minute = Math.max(0, Math.min(59, parseInt(match24[2], 10)));
    const hour = Math.max(0, Math.min(23, rawHour));

    const period: 'AM' | 'PM' = hour >= 12 ? 'PM' : 'AM';
    let hour12 = hour % 12;
    if (hour12 === 0) hour12 = 12;

    return { hour, minute, hour12, period };
  }

  // Fallback to Date parsing if possible
  const parsedDate = new Date(clean);
  if (!isNaN(parsedDate.getTime())) {
    const hour = parsedDate.getHours();
    const minute = parsedDate.getMinutes();
    const period: 'AM' | 'PM' = hour >= 12 ? 'PM' : 'AM';
    let hour12 = hour % 12;
    if (hour12 === 0) hour12 = 12;
    return { hour, minute, hour12, period };
  }

  return { hour: 8, minute: 0, hour12: 8, period: 'AM' };
}

/**
 * Parses time strings and returns 24-hour hour and minute.
 * Compatible with legacy callers.
 */
export function parseCustomTimeString(timeStr?: string): { hour: number; minute: number } {
  const details = parseCanonical24HourTime(timeStr);
  return { hour: details.hour, minute: details.minute };
}

/**
 * Resolves the next Date/time a task reminder should trigger, taking into account
 * time slot defaults, custom time parsing, rollover if already passed today, and weekdays logic.
 */
export function resolveTaskReminderDate(input: TaskTimeInput): ResolvedTaskReminder {
  const timeSlot = input.timeSlot ?? 'morning';
  const repeat = (input.repeat as TaskRepeat) ?? 'once';

  let hour = 8;
  let minute = 0;

  if (timeSlot === 'custom' && input.customTime) {
    const parsed = parseCustomTimeString(input.customTime);
    hour = parsed.hour;
    minute = parsed.minute;
  } else if (DEFAULT_SLOT_HOURS[timeSlot]) {
    hour = DEFAULT_SLOT_HOURS[timeSlot].hour;
    minute = DEFAULT_SLOT_HOURS[timeSlot].minute;
  }

  const now = new Date();
  let targetDate = new Date(now);
  targetDate.setHours(hour, minute, 0, 0);

  if (repeat === 'date' && isValidDateKey(input.scheduledDate)) {
    targetDate = parseLocalDayKey(input.scheduledDate, hour, minute);
    if (targetDate.getTime() <= now.getTime()) {
      // Selected date/time already passed (same-day or overdue edit): clamp ahead so trigger stays valid
      targetDate = new Date(now.getTime() + 60_000);
    }
  } else if (repeat === 'weekdays') {
    // Weekdays = Mon (1) to Fri (5)
    if (targetDate.getTime() <= now.getTime()) {
      targetDate.setDate(targetDate.getDate() + 1);
    }
    const day = targetDate.getDay();
    if (day === 6) {
      // Saturday -> move to Monday (+2 days)
      targetDate.setDate(targetDate.getDate() + 2);
    } else if (day === 0) {
      // Sunday -> move to Monday (+1 day)
      targetDate.setDate(targetDate.getDate() + 1);
    }
  } else {
    // 'once' or 'daily'
    if (targetDate.getTime() <= now.getTime()) {
      targetDate.setDate(targetDate.getDate() + 1);
    }
  }

  return {
    hour,
    minute,
    date: targetDate,
  };
}

/**
 * Formats a task reminder time into a clean 12-hour display string with 2-digit padding and uppercase AM/PM.
 *
 * Examples:
 * - "00:00" -> "12:00 AM"
 * - "12:00" -> "12:00 PM"
 * - "00:30" -> "12:30 AM"
 * - "23:59" -> "11:59 PM"
 * - "08:00" -> "08:00 AM"
 * - "14:30" -> "02:30 PM"
 * - "morning" -> "Morning"
 */
export function formatTaskTimeDisplay(
  customTime?: string | null,
  timeSlot?: string | null,
): string | undefined {
  const normalizedSlot =
    timeSlot && typeof timeSlot === 'string' ? timeSlot.trim().toLowerCase() : undefined;
  const shouldUseCustomTime = !normalizedSlot || normalizedSlot === 'custom';

  if (
    shouldUseCustomTime &&
    customTime &&
    typeof customTime === 'string' &&
    customTime.trim().length > 0
  ) {
    const details = parseCanonical24HourTime(customTime);
    const displayHour = String(details.hour12).padStart(2, '0');
    const displayMinute = String(details.minute).padStart(2, '0');
    return `${displayHour}:${displayMinute} ${details.period}`;
  }

  if (timeSlot && typeof timeSlot === 'string' && timeSlot.trim().length > 0) {
    const slot = timeSlot.trim();
    if (slot.toLowerCase() !== 'custom') {
      return slot.charAt(0).toUpperCase() + slot.slice(1);
    }
  }

  return undefined;
}
