/* eslint-disable @typescript-eslint/no-require-imports */
import {
  computeAlarmModalLayoutMetrics,
  computeNextAlarmDate,
  extractHourMinuteFromTask,
  formatAlarmPreviewLabel,
  formatAlarmTimeDisplay,
  formatCanonical24Hour,
  normalizeRingtoneSelection,
  validateAlarmTime,
} from '../src/features/quests/services/taskAlarmLogic';

export {};
const fs = require('fs');
const path = require('path');
declare const __dirname: string;

const MOBILE_ROOT = path.resolve(__dirname, '..');

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(MOBILE_ROOT, relPath), 'utf8');
}

function assertEqual<T>(actual: T, expected: T, message?: string): void {
  if (actual !== expected) {
    throw new Error(
      message ?? `Assertion failed: expected ${String(expected)}, got ${String(actual)}`,
    );
  }
}

function assertTrue(condition: boolean, message?: string): void {
  if (!condition) {
    throw new Error(message ?? 'Assertion failed: expected true');
  }
}

interface SimulatedAlarmRecord {
  taskId: string;
  requestCode: number;
  title: string;
  hour: number;
  minute: number;
  repeat: 'once' | 'daily' | 'weekdays';
  triggerAtMs: number;
  exact: boolean;
  ringtoneUri: string | null;
  ringtoneTitle: string | null;
}

class NativeAlarmManagerSimulator {
  private activeAlarms = new Map<string, SimulatedAlarmRecord>();
  exactPermissionGranted = true;
  notificationsGranted = true;

  private requestCodeFor(taskId: string): number {
    let hash = 0;
    for (let i = 0; i < taskId.length; i++) {
      hash = (hash * 31 + taskId.charCodeAt(i)) | 0;
    }
    return 60000 + ((hash & 0x7fffffff) % 50000000) * 4;
  }

  schedule(
    taskId: string,
    title: string,
    hour: number,
    minute: number,
    repeat: 'once' | 'daily' | 'weekdays',
    allowInexactFallback = false,
    now = new Date(),
    ringtoneUri: string | null = null,
    ringtoneTitle: string | null = null,
  ): { scheduled: boolean; exact: boolean; nextTriggerAtMs: number; reason: string | null } {
    const valid = validateAlarmTime(hour, minute);
    if (!valid.valid) {
      return { scheduled: false, exact: false, nextTriggerAtMs: 0, reason: valid.reason ?? 'ERR' };
    }
    if (!this.notificationsGranted) {
      return {
        scheduled: false,
        exact: false,
        nextTriggerAtMs: 0,
        reason: 'NOTIFICATION_PERMISSION_DENIED',
      };
    }
    if (!this.exactPermissionGranted && !allowInexactFallback) {
      return {
        scheduled: false,
        exact: false,
        nextTriggerAtMs: 0,
        reason: 'EXACT_ALARM_PERMISSION_REQUIRED',
      };
    }

    // Cancel existing entry for this taskId to prevent duplicates
    this.activeAlarms.delete(taskId);

    const normalizedRingtone = normalizeRingtoneSelection(ringtoneUri, ringtoneTitle);
    const computed = computeNextAlarmDate(hour, minute, repeat, now);
    this.activeAlarms.set(taskId, {
      taskId,
      requestCode: this.requestCodeFor(taskId),
      title,
      hour,
      minute,
      repeat,
      triggerAtMs: computed.nextTriggerDate.getTime(),
      exact: this.exactPermissionGranted,
      ringtoneUri: normalizedRingtone.ringtoneUri,
      ringtoneTitle: normalizedRingtone.ringtoneTitle,
    });

    return {
      scheduled: true,
      exact: this.exactPermissionGranted,
      nextTriggerAtMs: computed.nextTriggerDate.getTime(),
      reason: null,
    };
  }

  cancel(taskId: string): void {
    this.activeAlarms.delete(taskId);
  }

  getActiveCount(): number {
    return this.activeAlarms.size;
  }

  getByTaskId(taskId: string): SimulatedAlarmRecord | undefined {
    return this.activeAlarms.get(taskId);
  }
}

function runPhoneAlarmTests(): void {
  // 1. Validation & time extraction
  assertEqual(validateAlarmTime(0, 0).valid, true);
  assertEqual(validateAlarmTime(23, 59).valid, true);
  assertEqual(validateAlarmTime(-1, 30).valid, false);
  assertEqual(validateAlarmTime(24, 0).valid, false);
  assertEqual(validateAlarmTime(10, 60).valid, false);
  assertEqual(formatCanonical24Hour(7, 5), '07:05');
  assertEqual(formatAlarmTimeDisplay(0, 15, false), '12:15 AM');
  assertEqual(formatAlarmTimeDisplay(19, 30, false), '07:30 PM');
  assertEqual(formatAlarmTimeDisplay(19, 30, true), '19:30');
  const extracted = extractHourMinuteFromTask('custom', '21:45');
  assertEqual(extracted.hour, 21);
  assertEqual(extracted.minute, 45);

  // 2. Past time handling rolls to next day (same-day future stays today)
  const wednesday10am = new Date(2026, 10, 25, 10, 0, 0, 0); // Wed Nov 25, 2026 10:00
  const futureSameDay = computeNextAlarmDate(14, 30, 'once', wednesday10am);
  assertEqual(futureSameDay.rolledToFutureDay, false);
  assertEqual(futureSameDay.nextTriggerDate.getDate(), 25);

  const pastSameDay = computeNextAlarmDate(8, 15, 'once', wednesday10am);
  assertEqual(pastSameDay.rolledToFutureDay, true);
  assertEqual(pastSameDay.nextTriggerDate.getDate(), 26); // Thu Nov 26

  // 3. Daily recurrence rolls past time forward 1 day cleanly
  const dailyPast = computeNextAlarmDate(9, 0, 'daily', wednesday10am);
  assertEqual(dailyPast.nextTriggerDate.getDate(), 26);
  assertEqual(dailyPast.nextTriggerDate.getHours(), 9);

  // 4. Weekday recurrence skips Saturday & Sunday onto Monday
  const fridayNight = new Date(2026, 10, 27, 22, 0, 0, 0); // Fri Nov 27, 2026 22:00
  const weekdayNext = computeNextAlarmDate(7, 30, 'weekdays', fridayNight);
  // Fri 22:00 -> Sat 07:30 -> skipped to Mon Nov 30
  assertEqual(weekdayNext.nextTriggerDate.getDay(), 1); // Monday
  assertEqual(weekdayNext.nextTriggerDate.getDate(), 30);

  const sundayAfternoon = new Date(2026, 10, 29, 15, 0, 0, 0); // Sun Nov 29, 2026
  const weekdayFromSunday = computeNextAlarmDate(18, 0, 'weekdays', sundayAfternoon);
  assertEqual(weekdayFromSunday.nextTriggerDate.getDay(), 1); // Monday
  assertEqual(weekdayFromSunday.nextTriggerDate.getDate(), 30);

  // 5. Preview formatting matches 12h / 24h preference
  const preview12 = formatAlarmPreviewLabel(18, 45, 'weekdays', false, wednesday10am);
  assertTrue(preview12.includes('Today at 06:45 PM'), `Unexpected 12h preview: ${preview12}`);
  const preview24 = formatAlarmPreviewLabel(18, 45, 'daily', true, wednesday10am);
  assertTrue(preview24.includes('Today at 18:45'), `Unexpected 24h preview: ${preview24}`);

  // 6. Native AlarmManager permissions, edits, cancellations, ringtone persistence & duplicate prevention
  const sim = new NativeAlarmManagerSimulator();
  sim.exactPermissionGranted = false;
  const rejected = sim.schedule('task-1', 'Morning Run', 6, 30, 'daily', false, wednesday10am);
  assertEqual(rejected.scheduled, false);
  assertEqual(rejected.reason, 'EXACT_ALARM_PERMISSION_REQUIRED');
  assertEqual(sim.getActiveCount(), 0);

  // Explicit fallback works cleanly when user chooses approximate alarm with default ringtone
  const fallbackOk = sim.schedule('task-1', 'Morning Run', 6, 30, 'daily', true, wednesday10am);
  assertEqual(fallbackOk.scheduled, true);
  assertEqual(fallbackOk.exact, false);
  assertEqual(sim.getActiveCount(), 1);
  assertEqual(sim.getByTaskId('task-1')?.ringtoneUri, null);

  // Duplicate / edit update replaces in-place without spawning a second alarm and preserves custom ringtone
  sim.exactPermissionGranted = true;
  const edited = sim.schedule(
    'task-1',
    'Evening Workout',
    20,
    15,
    'weekdays',
    false,
    wednesday10am,
    'content://media/internal/audio/media/42',
    'Argon',
  );
  assertEqual(edited.scheduled, true);
  assertEqual(edited.exact, true);
  assertEqual(sim.getActiveCount(), 1);
  assertEqual(sim.getByTaskId('task-1')?.title, 'Evening Workout');
  assertEqual(sim.getByTaskId('task-1')?.hour, 20);
  assertEqual(sim.getByTaskId('task-1')?.ringtoneUri, 'content://media/internal/audio/media/42');
  assertEqual(sim.getByTaskId('task-1')?.ringtoneTitle, 'Argon');

  // Cancellation cleanly removes alarm
  sim.cancel('task-1');
  assertEqual(sim.getActiveCount(), 0);
  assertEqual(sim.getByTaskId('task-1'), undefined);

  // 7. Ringtone normalization checks
  const defNorm = normalizeRingtoneSelection(null, null);
  assertEqual(defNorm.ringtoneUri, null);
  assertEqual(defNorm.ringtoneTitle, null);
  assertEqual(defNorm.displayLabel, 'Default');

  const customNorm = normalizeRingtoneSelection(
    '  content://media/internal/audio/media/88  ',
    '  Neon  ',
  );
  assertEqual(customNorm.ringtoneUri, 'content://media/internal/audio/media/88');
  assertEqual(customNorm.ringtoneTitle, 'Neon');
  assertEqual(customNorm.displayLabel, 'Neon');

  const missingTitleNorm = normalizeRingtoneSelection('content://settings/system/ringtone', '   ');
  assertEqual(missingTitleNorm.displayLabel, 'Custom Ringtone');

  // 8. Responsive popup layout fits common Android screens WITHOUT scrolling (both 12H & 24H)
  const commonScreens = [
    { name: 'Compact 360x640', w: 360, h: 640, top: 24, bottom: 24 },
    { name: 'Standard 360x800', w: 360, h: 800, top: 32, bottom: 24 },
    { name: 'Pixel 393x851', w: 393, h: 851, top: 44, bottom: 24 },
    { name: 'Tall 412x915', w: 412, h: 915, top: 44, bottom: 32 },
  ];
  for (const screen of commonScreens) {
    const metrics12 = computeAlarmModalLayoutMetrics({
      windowWidth: screen.w,
      windowHeight: screen.h,
      topInset: screen.top,
      bottomInset: screen.bottom,
      use24Hour: false,
    });
    assertTrue(
      metrics12.fitsWithoutScrolling,
      `${screen.name} 12h layout must fit without scrolling (est ${metrics12.estimatedTotalHeight}dp)`,
    );

    const metrics24 = computeAlarmModalLayoutMetrics({
      windowWidth: screen.w,
      windowHeight: screen.h,
      topInset: screen.top,
      bottomInset: screen.bottom,
      use24Hour: true,
    });
    assertTrue(
      metrics24.fitsWithoutScrolling,
      `${screen.name} 24h layout must fit without scrolling (est ${metrics24.estimatedTotalHeight}dp)`,
    );

    const metrics12WithNotice = computeAlarmModalLayoutMetrics({
      windowWidth: screen.w,
      windowHeight: screen.h,
      topInset: screen.top,
      bottomInset: screen.bottom,
      use24Hour: false,
      hasNotice: true,
    });
    assertTrue(
      metrics12WithNotice.fitsWithoutScrolling,
      `${screen.name} 12h + notice must fit without scrolling (est ${metrics12WithNotice.estimatedTotalHeight}dp vs avail ${metrics12WithNotice.availableHeight}dp)`,
    );

    const metrics24WithNotice = computeAlarmModalLayoutMetrics({
      windowWidth: screen.w,
      windowHeight: screen.h,
      topInset: screen.top,
      bottomInset: screen.bottom,
      use24Hour: true,
      hasNotice: true,
    });
    assertTrue(
      metrics24WithNotice.fitsWithoutScrolling,
      `${screen.name} 24h + notice must fit without scrolling (est ${metrics24WithNotice.estimatedTotalHeight}dp vs avail ${metrics24WithNotice.availableHeight}dp)`,
    );
  }

  // 9. UI & Native Integration wiring verification
  const modalSrc = readProjectFile('src/components/tasks/PhoneAlarmModal.tsx');
  assertTrue(modalSrc.includes('Set Ringtone'), 'Popup must contain "Set Ringtone" title');
  assertTrue(
    modalSrc.includes('Choose your alarm ringtone'),
    'Popup must contain "Choose your alarm ringtone" subtitle',
  );
  assertTrue(!modalSrc.includes('Set Music'), 'Popup must not reference "Set Music"');
  assertTrue(!modalSrc.includes('<ScrollView'), 'Popup must NOT wrap content in a ScrollView');

  const bottomSheetSrc = readProjectFile('src/components/tasks/TaskBottomSheet.tsx');
  assertTrue(bottomSheetSrc.includes('initialRingtoneUri'));
  assertTrue(bottomSheetSrc.includes('initialRingtoneTitle'));
  assertTrue(bottomSheetSrc.includes('alarmRingtoneUri'));

  const missionQueriesSrc = readProjectFile('src/features/quests/hooks/useMissionQueries.ts');
  assertTrue(missionQueriesSrc.includes('alarmRingtoneUri'));
  assertTrue(missionQueriesSrc.includes('alarmRingtoneTitle'));

  const receiverKt = readProjectFile(
    'android/app/src/main/java/com/realleveling/app/TaskAlarmReceiver.kt',
  );
  assertTrue(receiverKt.includes('resolvePlayableRingtoneUri'));
  assertTrue(receiverKt.includes('channelIdForRingtone'));

  const moduleKt = readProjectFile(
    'android/app/src/main/java/com/realleveling/app/TaskAlarmSchedulerModule.kt',
  );
  assertTrue(moduleKt.includes('ACTION_RINGTONE_PICKER'));
  assertTrue(moduleKt.includes('openRingtonePicker'));

  console.warn(
    '✅ All Phone Alarm scheduling, ringtone persistence, layout & recurrence tests passed.',
  );
}

runPhoneAlarmTests();
