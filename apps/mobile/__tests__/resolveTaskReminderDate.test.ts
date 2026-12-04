import {
  toCanonical24HourTime,
  parseCanonical24HourTime,
  parseCustomTimeString,
  formatTaskTimeDisplay,
  resolveTaskReminderDate,
} from '../src/features/quests/utils/resolveTaskReminderDate';

function assertStrictEqual<T>(actual: T, expected: T, message?: string) {
  if (actual !== expected) {
    throw new Error(
      message ||
        `Assertion failed: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

function assertDeepEqual<T>(actual: T, expected: T, message?: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      message ||
        `Assertion failed: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

export function runTimePipelineTests(): boolean {
  console.log('[TEST] Starting Time Pipeline & Canonical 24-Hour Conversion tests...');

  // 1. toCanonical24HourTime
  assertStrictEqual(toCanonical24HourTime(12, 0, 'AM'), '00:00', '12:00 AM -> 00:00');
  assertStrictEqual(toCanonical24HourTime(12, 0, 'PM'), '12:00', '12:00 PM -> 12:00');
  assertStrictEqual(toCanonical24HourTime(12, 30, 'AM'), '00:30', '12:30 AM -> 00:30');
  assertStrictEqual(toCanonical24HourTime(11, 59, 'PM'), '23:59', '11:59 PM -> 23:59');
  assertStrictEqual(toCanonical24HourTime(8, 0, 'AM'), '08:00', '08:00 AM -> 08:00');
  assertStrictEqual(toCanonical24HourTime(2, 30, 'PM'), '14:30', '02:30 PM -> 14:30');

  // 2. parseCanonical24HourTime
  assertDeepEqual(parseCanonical24HourTime('00:00'), {
    hour: 0,
    minute: 0,
    hour12: 12,
    period: 'AM',
  });
  assertDeepEqual(parseCanonical24HourTime('12:00'), {
    hour: 12,
    minute: 0,
    hour12: 12,
    period: 'PM',
  });
  assertDeepEqual(parseCanonical24HourTime('00:30'), {
    hour: 0,
    minute: 30,
    hour12: 12,
    period: 'AM',
  });
  assertDeepEqual(parseCanonical24HourTime('23:59'), {
    hour: 23,
    minute: 59,
    hour12: 11,
    period: 'PM',
  });
  assertDeepEqual(parseCanonical24HourTime('14:30'), {
    hour: 14,
    minute: 30,
    hour12: 2,
    period: 'PM',
  });
  assertDeepEqual(parseCanonical24HourTime('12:00 AM'), {
    hour: 0,
    minute: 0,
    hour12: 12,
    period: 'AM',
  });
  assertDeepEqual(parseCanonical24HourTime('12:00 PM'), {
    hour: 12,
    minute: 0,
    hour12: 12,
    period: 'PM',
  });
  assertDeepEqual(parseCanonical24HourTime('12:30 AM'), {
    hour: 0,
    minute: 30,
    hour12: 12,
    period: 'AM',
  });
  assertDeepEqual(parseCanonical24HourTime('11:59 PM'), {
    hour: 23,
    minute: 59,
    hour12: 11,
    period: 'PM',
  });
  assertDeepEqual(parseCanonical24HourTime('02:30\u202FPM'), {
    hour: 14,
    minute: 30,
    hour12: 2,
    period: 'PM',
  });

  // 3. parseCustomTimeString
  assertDeepEqual(parseCustomTimeString('00:00'), { hour: 0, minute: 0 });
  assertDeepEqual(parseCustomTimeString('14:30'), { hour: 14, minute: 30 });
  assertDeepEqual(parseCustomTimeString('12:30 AM'), { hour: 0, minute: 30 });
  assertDeepEqual(parseCustomTimeString('11:59 PM'), { hour: 23, minute: 59 });

  // 4. formatTaskTimeDisplay
  assertStrictEqual(formatTaskTimeDisplay('00:00'), '12:00 AM');
  assertStrictEqual(formatTaskTimeDisplay('12:00'), '12:00 PM');
  assertStrictEqual(formatTaskTimeDisplay('00:30'), '12:30 AM');
  assertStrictEqual(formatTaskTimeDisplay('23:59'), '11:59 PM');
  assertStrictEqual(formatTaskTimeDisplay('08:00'), '08:00 AM');
  assertStrictEqual(formatTaskTimeDisplay('14:30'), '02:30 PM');
  assertStrictEqual(formatTaskTimeDisplay(null, 'morning'), 'Morning');
  assertStrictEqual(formatTaskTimeDisplay(null, 'afternoon'), 'Afternoon');
  assertStrictEqual(formatTaskTimeDisplay(null, 'evening'), 'Evening');

  // 5. resolveTaskReminderDate
  const resCustom = resolveTaskReminderDate({
    timeSlot: 'custom',
    customTime: '14:30',
    repeat: 'once',
  });
  assertStrictEqual(resCustom.hour, 14);
  assertStrictEqual(resCustom.minute, 30);

  const resMorning = resolveTaskReminderDate({ timeSlot: 'morning', repeat: 'daily' });
  assertStrictEqual(resMorning.hour, 8);
  assertStrictEqual(resMorning.minute, 0);

  console.log('[TEST] All Time Pipeline tests passed successfully!');
  return true;
}

runTimePipelineTests();
