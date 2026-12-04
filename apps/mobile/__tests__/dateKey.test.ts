import { getLocalDayKey, isWeekday, getMsUntilNextMidnight } from '../src/utils/dateKey';

function assertStrictEqual<T>(actual: T, expected: T, message?: string) {
  if (actual !== expected) {
    throw new Error(
      message ||
        `Assertion failed: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

export function runDateKeyTests(): boolean {
  console.log('[TEST] Starting dateKey & Timezone tests...');

  // 1. getLocalDayKey
  const fixedDate = new Date(2026, 10, 19, 14, 30, 0); // Month is 0-indexed: 10 = Nov
  assertStrictEqual(getLocalDayKey(fixedDate), '2026-11-19', 'Local date key formatted YYYY-MM-DD');

  // Timezone check: 2026-11-19T20:00:00Z is 2026-11-20 in Asia/Kolkata (+5:30)
  const utcDate = new Date('2026-11-19T20:00:00Z');
  assertStrictEqual(
    getLocalDayKey(utcDate, 'Asia/Kolkata'),
    '2026-11-20',
    'Timezone rollover to Asia/Kolkata next day',
  );
  assertStrictEqual(
    getLocalDayKey(utcDate, 'UTC'),
    '2026-11-19',
    'Timezone remains current day in UTC',
  );

  // Single-digit month and day padding
  const singleDigitDate = new Date(2026, 0, 5, 10, 0, 0);
  assertStrictEqual(getLocalDayKey(singleDigitDate), '2026-01-05', 'Single-digit padding');

  // 2. isWeekday
  const monday = new Date(2026, 10, 16); // Monday
  const friday = new Date(2026, 10, 20); // Friday
  const saturday = new Date(2026, 10, 21); // Saturday
  const sunday = new Date(2026, 10, 22); // Sunday

  assertStrictEqual(isWeekday(monday), true, 'Monday is weekday');
  assertStrictEqual(isWeekday(friday), true, 'Friday is weekday');
  assertStrictEqual(isWeekday(saturday), false, 'Saturday is not weekday');
  assertStrictEqual(isWeekday(sunday), false, 'Sunday is not weekday');

  // 3. getMsUntilNextMidnight
  const now = new Date(2026, 10, 19, 23, 59, 50, 0); // 10 seconds before midnight
  const ms = getMsUntilNextMidnight(now);
  assertStrictEqual(ms, 11000, 'Calculates 11s until 00:00:01 next day');

  console.log('[TEST] All dateKey tests passed successfully!');
  return true;
}

runDateKeyTests();
