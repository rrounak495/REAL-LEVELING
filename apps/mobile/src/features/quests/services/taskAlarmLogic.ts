import { type TaskRepeat, type TaskTimeSlot } from '@/types/task.types';
import { parseCanonical24HourTime } from '@/features/quests/utils/resolveTaskReminderDate';

export interface ValidatedAlarmTime {
  valid: boolean;
  hour: number; // 0..23
  minute: number; // 0..59
  reason?: string;
}

export interface NextAlarmComputation {
  hour: number;
  minute: number;
  repeat: TaskRepeat;
  nextTriggerDate: Date;
  rolledToFutureDay: boolean;
}

const DEFAULT_SLOT_MAP: Record<string, { hour: number; minute: number }> = {
  morning: { hour: 8, minute: 0 },
  afternoon: { hour: 13, minute: 0 },
  evening: { hour: 19, minute: 0 },
};

export function validateAlarmTime(hour: number, minute: number): ValidatedAlarmTime {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    return {
      valid: false,
      hour: 0,
      minute: 0,
      reason: 'Hour must be an integer between 0 and 23.',
    };
  }
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    return {
      valid: false,
      hour: 0,
      minute: 0,
      reason: 'Minute must be an integer between 0 and 59.',
    };
  }
  return { valid: true, hour, minute };
}

export function extractHourMinuteFromTask(
  timeSlot?: TaskTimeSlot | string | null,
  customTime?: string | null,
): { hour: number; minute: number } {
  if ((timeSlot === 'custom' || !timeSlot) && customTime) {
    const parsed = parseCanonical24HourTime(customTime);
    return { hour: parsed.hour, minute: parsed.minute };
  }
  if (timeSlot && DEFAULT_SLOT_MAP[timeSlot]) {
    return DEFAULT_SLOT_MAP[timeSlot]!;
  }
  if (customTime) {
    const parsed = parseCanonical24HourTime(customTime);
    return { hour: parsed.hour, minute: parsed.minute };
  }
  return { hour: 8, minute: 0 };
}

export function formatCanonical24Hour(hour: number, minute: number): string {
  const safeHour = Math.max(0, Math.min(23, Math.floor(hour)));
  const safeMinute = Math.max(0, Math.min(59, Math.floor(minute)));
  return `${String(safeHour).padStart(2, '0')}:${String(safeMinute).padStart(2, '0')}`;
}

export function formatAlarmTimeDisplay(hour: number, minute: number, use24Hour: boolean): string {
  const safeHour = Math.max(0, Math.min(23, Math.floor(hour)));
  const safeMinute = Math.max(0, Math.min(59, Math.floor(minute)));
  const mStr = String(safeMinute).padStart(2, '0');

  if (use24Hour) {
    return `${String(safeHour).padStart(2, '0')}:${mStr}`;
  }

  const period = safeHour >= 12 ? 'PM' : 'AM';
  const h12 = safeHour % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${period}`;
}

/**
 * Computes the exact next local trigger Date for an Android alarm.
 * If the chosen time today has already passed (<= now), cleanly rolls forward.
 * For `weekdays`, skips Saturday and Sunday onto the next Monday.
 */
export function computeNextAlarmDate(
  hour: number,
  minute: number,
  repeat: TaskRepeat | string = 'once',
  now: Date = new Date(),
): NextAlarmComputation {
  const normalizedRepeat: TaskRepeat =
    repeat === 'daily' || repeat === 'weekdays' ? repeat : 'once';

  const validation = validateAlarmTime(hour, minute);
  if (!validation.valid) {
    throw new Error(validation.reason || 'Invalid alarm time');
  }

  const target = new Date(now.getTime());
  target.setHours(hour, minute, 0, 0);

  let rolledToFutureDay = false;
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
    rolledToFutureDay = true;
  }

  if (normalizedRepeat === 'weekdays') {
    const day = target.getDay();
    if (day === 6) {
      target.setDate(target.getDate() + 2);
      rolledToFutureDay = true;
    } else if (day === 0) {
      target.setDate(target.getDate() + 1);
      rolledToFutureDay = true;
    }
  }

  return {
    hour,
    minute,
    repeat: normalizedRepeat,
    nextTriggerDate: target,
    rolledToFutureDay,
  };
}

export function formatAlarmPreviewLabel(
  hour: number,
  minute: number,
  repeat: TaskRepeat | string,
  use24Hour: boolean,
  now: Date = new Date(),
): string {
  const computed = computeNextAlarmDate(hour, minute, repeat, now);
  const timeText = formatAlarmTimeDisplay(hour, minute, use24Hour);

  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetMidnight = new Date(
    computed.nextTriggerDate.getFullYear(),
    computed.nextTriggerDate.getMonth(),
    computed.nextTriggerDate.getDate(),
  ).getTime();
  const dayDiff = Math.round((targetMidnight - todayMidnight) / 86_400_000);

  let dayPrefix = 'Today';
  if (dayDiff === 1) {
    dayPrefix = 'Tomorrow';
  } else if (dayDiff > 1) {
    dayPrefix = computed.nextTriggerDate.toLocaleDateString('en-US', { weekday: 'short' });
  }

  const repeatSuffix =
    computed.repeat === 'daily'
      ? ' • Repeats Daily'
      : computed.repeat === 'weekdays'
        ? ' • Mon–Fri'
        : ' • Once';

  return `${dayPrefix} at ${timeText}${repeatSuffix}`;
}

export interface NormalizedRingtoneSelection {
  ringtoneUri: string | null;
  ringtoneTitle: string | null;
  displayLabel: string;
}

/**
 * Normalizes a task alarm ringtone selection so null/blank URIs cleanly use
 * the system default alarm sound while custom URIs preserve their display name.
 */
export function normalizeRingtoneSelection(
  uri?: string | null,
  title?: string | null,
): NormalizedRingtoneSelection {
  const cleanUri = typeof uri === 'string' && uri.trim().length > 0 ? uri.trim() : null;
  if (!cleanUri) {
    return {
      ringtoneUri: null,
      ringtoneTitle: null,
      displayLabel: 'Default',
    };
  }
  const cleanTitle =
    typeof title === 'string' && title.trim().length > 0 ? title.trim() : 'Custom Ringtone';
  return {
    ringtoneUri: cleanUri,
    ringtoneTitle: cleanTitle,
    displayLabel: cleanTitle,
  };
}

export interface AlarmModalLayoutMetrics {
  availableHeight: number;
  cardWidth: number;
  cardPaddingHorizontal: number;
  cardPaddingVertical: number;
  isCompactHeight: boolean;
  chipHeight: number;
  rowGap: number;
  sectionGap: number;
  estimatedTotalHeight: number;
  fitsWithoutScrolling: boolean;
}

/**
 * Computes responsive sizing for PhoneAlarmModal so every required section
 * (header, time display, AM/PM, preview, hour grid, minute grid, Set Ringtone,
 * optional permission notice, and Cancel/Set Alarm footer) stays visible without
 * scrolling across common Android screen heights and densities.
 */
export function computeAlarmModalLayoutMetrics(params: {
  windowWidth: number;
  windowHeight: number;
  topInset?: number | undefined;
  bottomInset?: number | undefined;
  use24Hour?: boolean | undefined;
  hasNotice?: boolean | undefined;
}): AlarmModalLayoutMetrics {
  const topInset = Math.max(params.topInset ?? 0, 8);
  const bottomInset = Math.max(params.bottomInset ?? 0, 8);
  const availableHeight = Math.max(420, params.windowHeight - topInset - bottomInset - 16);
  const hasNotice = Boolean(params.hasNotice);
  const isCompactHeight =
    availableHeight < 650 || hasNotice || Boolean(params.use24Hour && availableHeight < 710);

  const cardWidth = Math.min(Math.max(params.windowWidth - 20, 300), 460);
  const cardPaddingHorizontal = params.windowWidth < 360 ? 12 : 16;
  const cardPaddingVertical = hasNotice && availableHeight < 620 ? 10 : isCompactHeight ? 12 : 16;
  const rowGap = hasNotice && availableHeight < 620 ? 4 : isCompactHeight ? 5 : 6;
  const sectionGap = hasNotice && availableHeight < 620 ? 5 : isCompactHeight ? 7 : 11;
  const chipHeight =
    hasNotice && availableHeight < 620
      ? 31
      : isCompactHeight
        ? params.use24Hour
          ? 31
          : 34
        : params.use24Hour
          ? 34
          : 38;

  const hourRows = params.use24Hour ? 4 : 2;
  const minuteRows = 2;
  const noticeHeight = hasNotice ? 82 + sectionGap : 0;

  const estimatedTotalHeight =
    cardPaddingVertical * 2 +
    38 + // Header
    sectionGap +
    (isCompactHeight ? 50 : 58) + // Time display + AM/PM box
    18 + // Preview label
    sectionGap +
    17 + // HOUR label
    hourRows * chipHeight +
    (hourRows - 1) * rowGap +
    sectionGap +
    22 + // MINUTE header + stepper
    minuteRows * chipHeight +
    (minuteRows - 1) * rowGap +
    sectionGap +
    (isCompactHeight ? 44 : 50) + // Set Ringtone row
    sectionGap +
    noticeHeight +
    42; // Footer buttons

  return {
    availableHeight,
    cardWidth,
    cardPaddingHorizontal,
    cardPaddingVertical,
    isCompactHeight,
    chipHeight,
    rowGap,
    sectionGap,
    estimatedTotalHeight,
    fitsWithoutScrolling: estimatedTotalHeight <= availableHeight,
  };
}
