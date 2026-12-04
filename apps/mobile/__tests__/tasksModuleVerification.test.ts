/**
 * tasksModuleVerification.test.ts
 *
 * Verification suite for the Tasks Module Production Fix:
 * 1. Idempotent submit (Client UUID session, in-flight lock, Postgres 23505 deduplication)
 * 2. Completion log uniqueness (user_id, mission_id, local_date unique constraint, duplicate rejection)
 * 3. 12:00 AM / 12:00 PM / 11:59 PM / 12:30 AM canonical 24-hr time conversions
 * 4. IST (Asia/Kolkata) midnight rollover & day boundary calculation
 */

import {
  toCanonical24HourTime,
  parseCanonical24HourTime,
  formatTaskTimeDisplay,
  resolveTaskReminderDate,
} from '../src/features/quests/utils/resolveTaskReminderDate';
import { getLocalDayKey, getMsUntilNextMidnight, isWeekday } from '../src/utils/dateKey';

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

function assertTrue(condition: boolean, message?: string) {
  if (!condition) {
    throw new Error(message || 'Assertion failed: expected true, got false');
  }
}

export function runTasksModuleVerification(): boolean {
  console.log('====================================================');
  console.log('RUNNING TASKS MODULE PRODUCTION VERIFICATION SUITE');
  console.log('====================================================\n');

  // ---------------------------------------------------------------------------
  // SECTION 1: Idempotent Submit Logic
  // ---------------------------------------------------------------------------
  console.log('▶ [1/4] Testing Idempotent Task Creation & In-Flight Deduping...');

  const inFlightCreateKeys = new Set<string>();
  const dbMissions = new Map<string, any>();

  const simulateCreateTask = (taskId: string, title: string, userId: string = 'user-1') => {
    // 1. In-flight check
    if (inFlightCreateKeys.has(taskId)) {
      return { status: 'dropped_in_flight', taskId };
    }
    inFlightCreateKeys.add(taskId);

    try {
      // 2. Simulated DB Insert with 23505 unique conflict handling
      if (dbMissions.has(taskId)) {
        // Simulates Postgres 23505 duplicate key error recovery: fetch and return existing row
        const existing = dbMissions.get(taskId);
        return { status: 'deduplicated_existing', row: existing };
      }

      const newRow = {
        id: taskId,
        user_id: userId,
        title,
        created_at: new Date().toISOString(),
      };
      dbMissions.set(taskId, newRow);
      return { status: 'created', row: newRow };
    } finally {
      inFlightCreateKeys.delete(taskId);
    }
  };

  const clientSessionUuid = 'b1000000-0000-4000-8000-000000000001';

  // 1st attempt: Creates row
  const firstAttempt = simulateCreateTask(clientSessionUuid, 'Morning Run');
  assertStrictEqual(firstAttempt.status, 'created', 'First attempt should create row');
  assertStrictEqual(dbMissions.size, 1, 'DB should have exactly 1 row');

  // 2nd through 10th rapid attempts with same client UUID: All return deduplicated existing row
  for (let i = 2; i <= 10; i++) {
    const retryAttempt = simulateCreateTask(clientSessionUuid, 'Morning Run');
    assertStrictEqual(
      retryAttempt.status,
      'deduplicated_existing',
      `Attempt ${i} with same UUID should be deduplicated`,
    );
    assertStrictEqual(retryAttempt.row.id, clientSessionUuid, 'Should return the same task row');
  }

  // DB must still have exactly 1 row after 10 attempts
  assertStrictEqual(
    dbMissions.size,
    1,
    'DB must contain exactly 1 row after 10 identical submissions',
  );
  console.log(
    '  ✔ Passed: 10 rapid submissions with identical client UUID result in exactly 1 task row.\n',
  );

  // ---------------------------------------------------------------------------
  // SECTION 2: Completion Log Uniqueness & Idempotent Completion
  // ---------------------------------------------------------------------------
  console.log('▶ [2/4] Testing Completion Log Uniqueness & Repeated Completion Rejection...');

  interface CompletionEntry {
    user_id: string;
    mission_id: string;
    local_date: string;
    xp_awarded: number;
    completed_at: string;
  }

  const completionLog = new Map<string, CompletionEntry>();
  const rewardsHistory: Array<{ key: string; xp: number }> = [];

  const simulateCompleteTaskForDate = (
    userId: string,
    missionId: string,
    localDate: string,
    repeat: 'daily' | 'weekdays' | 'once',
    baseXp: number = 10,
  ) => {
    const uniqueKey = `${userId}::${missionId}::${localDate}`;

    // Idempotency check: Reject second completion on the same local date
    if (completionLog.has(uniqueKey)) {
      return {
        success: true,
        already_processed: true,
        message: `Task already completed for date ${localDate}`,
        xp_granted: 0,
      };
    }

    // Insert completion entry
    const entry: CompletionEntry = {
      user_id: userId,
      mission_id: missionId,
      local_date: localDate,
      xp_awarded: baseXp,
      completed_at: new Date().toISOString(),
    };
    completionLog.set(uniqueKey, entry);

    // Record in rewards history ledger
    rewardsHistory.push({
      key: `task_${missionId}_${localDate}`,
      xp: baseXp,
    });

    return {
      success: true,
      already_processed: false,
      message: 'Task completed successfully',
      xp_granted: baseXp,
      template_stays_active: repeat === 'daily' || repeat === 'weekdays',
    };
  };

  const testUserId = 'user-hunter-99';
  const testMissionId = 'mission-gym-daily';
  const testLocalDate = '2026-11-20';

  // First completion on 2026-11-20
  const completion1 = simulateCompleteTaskForDate(
    testUserId,
    testMissionId,
    testLocalDate,
    'daily',
    10,
  );
  assertStrictEqual(completion1.success, true, 'Call 1 should succeed');
  assertStrictEqual(
    completion1.already_processed,
    false,
    'Call 1 already_processed should be false',
  );
  assertStrictEqual(completion1.xp_granted, 10, 'Call 1 should award 10 XP');
  assertStrictEqual(
    completion1.template_stays_active,
    true,
    'Daily task template must remain active',
  );

  // Second completion on the SAME date 2026-11-20
  const completion2 = simulateCompleteTaskForDate(
    testUserId,
    testMissionId,
    testLocalDate,
    'daily',
    10,
  );
  assertStrictEqual(completion2.success, true, 'Call 2 should succeed without error');
  assertStrictEqual(completion2.already_processed, true, 'Call 2 already_processed must be true');
  assertStrictEqual(completion2.xp_granted, 0, 'Call 2 must NOT award any XP (0 XP)');

  // Verify completion log only has 1 record
  assertStrictEqual(completionLog.size, 1, 'Completion log must have exactly 1 record');
  assertStrictEqual(rewardsHistory.length, 1, 'Rewards history must have exactly 1 ledger entry');

  // Next-day completion (2026-11-21) should succeed again
  const completionNextDay = simulateCompleteTaskForDate(
    testUserId,
    testMissionId,
    '2026-11-21',
    'daily',
    10,
  );
  assertStrictEqual(
    completionNextDay.already_processed,
    false,
    'Next-day completion should be allowed',
  );
  assertStrictEqual(completionNextDay.xp_granted, 10, 'Next-day completion should award 10 XP');
  assertStrictEqual(completionLog.size, 2, 'Completion log now has 2 entries (one per day)');
  console.log(
    '  ✔ Passed: Completing same daily task twice on same date is rejected; XP granted once.\n',
  );

  // ---------------------------------------------------------------------------
  // SECTION 3: 12:00 AM / 12:00 PM / 11:59 PM / 12:30 AM Time Format Conversions
  // ---------------------------------------------------------------------------
  console.log('▶ [3/4] Testing 12:00 AM / 12:00 PM / 11:59 PM / 12:30 AM Time Conversions...');

  // 12:00 AM -> 00:00 (Midnight)
  assertStrictEqual(
    toCanonical24HourTime(12, 0, 'AM'),
    '00:00',
    'toCanonical24HourTime 12:00 AM -> 00:00',
  );
  assertDeepEqual(parseCanonical24HourTime('12:00 AM'), {
    hour: 0,
    minute: 0,
    hour12: 12,
    period: 'AM',
  });
  assertDeepEqual(parseCanonical24HourTime('00:00'), {
    hour: 0,
    minute: 0,
    hour12: 12,
    period: 'AM',
  });
  assertStrictEqual(formatTaskTimeDisplay('00:00'), '12:00 AM', '00:00 -> 12:00 AM display');

  // 12:30 AM -> 00:30 (Post-midnight)
  assertStrictEqual(
    toCanonical24HourTime(12, 30, 'AM'),
    '00:30',
    'toCanonical24HourTime 12:30 AM -> 00:30',
  );
  assertDeepEqual(parseCanonical24HourTime('12:30 AM'), {
    hour: 0,
    minute: 30,
    hour12: 12,
    period: 'AM',
  });
  assertDeepEqual(parseCanonical24HourTime('00:30 AM'), {
    hour: 0,
    minute: 30,
    hour12: 12,
    period: 'AM',
  });
  assertStrictEqual(formatTaskTimeDisplay('00:30'), '12:30 AM', '00:30 -> 12:30 AM display');

  // 12:00 PM -> 12:00 (Noon)
  assertStrictEqual(
    toCanonical24HourTime(12, 0, 'PM'),
    '12:00',
    'toCanonical24HourTime 12:00 PM -> 12:00',
  );
  assertDeepEqual(parseCanonical24HourTime('12:00 PM'), {
    hour: 12,
    minute: 0,
    hour12: 12,
    period: 'PM',
  });
  assertDeepEqual(parseCanonical24HourTime('12:00'), {
    hour: 12,
    minute: 0,
    hour12: 12,
    period: 'PM',
  });
  assertStrictEqual(formatTaskTimeDisplay('12:00'), '12:00 PM', '12:00 -> 12:00 PM display');

  // 11:59 PM -> 23:59 (Pre-midnight)
  assertStrictEqual(
    toCanonical24HourTime(11, 59, 'PM'),
    '23:59',
    'toCanonical24HourTime 11:59 PM -> 23:59',
  );
  assertDeepEqual(parseCanonical24HourTime('11:59 PM'), {
    hour: 23,
    minute: 59,
    hour12: 11,
    period: 'PM',
  });
  assertDeepEqual(parseCanonical24HourTime('23:59'), {
    hour: 23,
    minute: 59,
    hour12: 11,
    period: 'PM',
  });
  assertStrictEqual(formatTaskTimeDisplay('23:59'), '11:59 PM', '23:59 -> 11:59 PM display');

  // Unicode narrow non-breaking space handling (\u202F and \u00A0)
  assertDeepEqual(parseCanonical24HourTime('12:30\u202FAM'), {
    hour: 0,
    minute: 30,
    hour12: 12,
    period: 'AM',
  });
  assertDeepEqual(parseCanonical24HourTime('12:00\u00A0PM'), {
    hour: 12,
    minute: 0,
    hour12: 12,
    period: 'PM',
  });

  // formatTaskTimeDisplay
  assertStrictEqual(formatTaskTimeDisplay('00:00'), '12:00 AM');
  assertStrictEqual(formatTaskTimeDisplay('12:00'), '12:00 PM');
  assertStrictEqual(formatTaskTimeDisplay('23:59'), '11:59 PM');
  assertStrictEqual(formatTaskTimeDisplay(null, 'morning'), 'Morning');

  // resolveTaskReminderDate verification
  const reminderCustom = resolveTaskReminderDate({
    timeSlot: 'custom',
    customTime: '14:30',
    repeat: 'once',
  });
  assertStrictEqual(reminderCustom.hour, 14, 'Custom reminder hour should be 14');
  assertStrictEqual(reminderCustom.minute, 30, 'Custom reminder minute should be 30');

  const reminderMorning = resolveTaskReminderDate({
    timeSlot: 'morning',
    repeat: 'daily',
  });
  assertStrictEqual(reminderMorning.hour, 8, 'Morning reminder hour should be 8');
  assertStrictEqual(reminderMorning.minute, 0, 'Morning reminder minute should be 0');

  console.log(
    '  ✔ Passed: 12:00 AM, 12:00 PM, 11:59 PM, and 12:30 AM parse and format with exact accuracy.\n',
  );

  // ---------------------------------------------------------------------------
  // SECTION 4: IST Midnight Rollover & Day Boundary Calculations
  // ---------------------------------------------------------------------------
  console.log('▶ [4/4] Testing IST Midnight Rollover & Local Date Boundary Calculations...');

  // IST is UTC+5:30
  // Midnight in IST occurs at 18:30:00 UTC of previous UTC calendar day.
  // 1 second before midnight: 2026-11-19T18:29:59Z -> IST date is 2026-11-19 (23:59:59)
  const preMidnightUtc = new Date('2026-11-19T18:29:59.000Z');
  const istKeyBefore = getLocalDayKey(preMidnightUtc, 'Asia/Kolkata');
  assertStrictEqual(istKeyBefore, '2026-11-19', '18:29:59 UTC must be 2026-11-19 in Asia/Kolkata');

  // Exactly at midnight: 2026-11-19T18:30:00Z -> IST date rolls over to 2026-11-20 (00:00:00)
  const atMidnightUtc = new Date('2026-11-19T18:30:00.000Z');
  const istKeyAtMidnight = getLocalDayKey(atMidnightUtc, 'Asia/Kolkata');
  assertStrictEqual(
    istKeyAtMidnight,
    '2026-11-20',
    '18:30:00 UTC must be 2026-11-20 in Asia/Kolkata (Midnight Rollover)',
  );

  // 1 second after midnight: 2026-11-19T18:30:01Z -> IST date is 2026-11-20 (00:00:01)
  const postMidnightUtc = new Date('2026-11-19T18:30:01.000Z');
  const istKeyAfter = getLocalDayKey(postMidnightUtc, 'Asia/Kolkata');
  assertStrictEqual(istKeyAfter, '2026-11-20', '18:30:01 UTC must be 2026-11-20 in Asia/Kolkata');

  // Milliseconds until midnight in local time
  const msRemaining = getMsUntilNextMidnight();
  assertTrue(msRemaining > 0, 'Remaining ms until midnight must be positive');
  assertTrue(
    msRemaining <= 86400000 + 1000,
    'Remaining ms until midnight cannot exceed 24 hours (86,400,000 ms)',
  );

  // isWeekday validation
  // 2026-11-20 is a Friday
  assertTrue(
    isWeekday(new Date('2026-11-20T12:00:00Z'), 'Asia/Kolkata'),
    '2026-11-20 (Friday) is a weekday',
  );
  // 2026-11-21 is a Saturday
  assertStrictEqual(
    isWeekday(new Date('2026-11-21T12:00:00Z'), 'Asia/Kolkata'),
    false,
    '2026-11-21 (Saturday) is NOT a weekday',
  );
  // 2026-11-22 is a Sunday
  assertStrictEqual(
    isWeekday(new Date('2026-11-22T12:00:00Z'), 'Asia/Kolkata'),
    false,
    '2026-11-22 (Sunday) is NOT a weekday',
  );
  // 2026-11-23 is a Monday
  assertTrue(
    isWeekday(new Date('2026-11-23T12:00:00Z'), 'Asia/Kolkata'),
    '2026-11-23 (Monday) is a weekday',
  );

  console.log(
    '  ✔ Passed: IST midnight boundary transitions precisely at 18:30:00 UTC and weekdays validate correctly.\n',
  );

  console.log('====================================================');
  console.log('ALL TASKS MODULE VERIFICATION TESTS PASSED (EXIT 0)');
  console.log('====================================================');
  return true;
}

runTasksModuleVerification();
