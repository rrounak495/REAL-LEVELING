/* eslint-disable @typescript-eslint/no-require-imports */
export {};
const fs = require('fs');
const path = require('path');

declare const __dirname: string;

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertTrue(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

const {
  getLocalDayKey,
  isValidDateKey,
  parseLocalDayKey,
  formatShortDateLabel,
  compareDayKeys,
} = require('../src/utils/dateKey');

const {
  resolveTaskReminderDate,
  formatTaskTimeDisplay,
} = require('../src/features/quests/utils/resolveTaskReminderDate');

// ── Part 2A: IST-Safe Local Date Helpers ─────────────────────────────────────
assertTrue(isValidDateKey('2026-12-05'), 'Valid YYYY-MM-DD key passes');
assertTrue(!isValidDateKey('2026-02-30'), 'Impossible Feb 30 fails');
assertTrue(!isValidDateKey('2026-12-5'), 'Unpadded day fails');

const dec5Local = parseLocalDayKey('2026-12-05', 8, 0);
assertEqual(dec5Local.getFullYear(), 2026, 'Local year must remain 2026');
assertEqual(dec5Local.getMonth(), 11, 'Local month must be December (11)');
assertEqual(dec5Local.getDate(), 5, 'Local day must remain 5 (no UTC off-by-one)');
assertEqual(dec5Local.getHours(), 8, 'Hour must be 08');
assertEqual(dec5Local.getMinutes(), 0, 'Minute must be 00');
assertEqual(getLocalDayKey(dec5Local), '2026-12-05', 'Round-trip local key matches');
assertEqual(
  formatShortDateLabel('2026-12-05'),
  '5 Dec',
  'Chip date formats cleanly without zero pad',
);
assertEqual(formatShortDateLabel('2026-01-19'), '19 Jan', 'Double-digit day formats cleanly');

assertEqual(compareDayKeys('2026-12-01', '2026-12-05'), -1, 'Earlier key sorts before later key');
assertEqual(compareDayKeys('2026-12-05', '2026-12-05'), 0, 'Equal keys return 0');
assertEqual(compareDayKeys('2026-12-06', '2026-12-05'), 1, 'Later key returns 1');

// ── Part 2B: Date-Task Notification Trigger Resolution (+0, +1, +2, +5 days) ─
for (const offsetDays of [1, 2, 5]) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const key = getLocalDayKey(d);
  const resolved = resolveTaskReminderDate({
    timeSlot: 'evening',
    repeat: 'date',
    scheduledDate: key,
  });
  assertEqual(
    getLocalDayKey(resolved.date),
    key,
    `+${offsetDays} day task targets exact local date`,
  );
  assertEqual(resolved.hour, 19, 'Evening slot resolves to 19:00');
  assertEqual(resolved.minute, 0, 'Evening slot resolves to :00');
}

const customFuture = new Date();
customFuture.setDate(customFuture.getDate() + 3);
const customKey = getLocalDayKey(customFuture);
const customResolved = resolveTaskReminderDate({
  timeSlot: 'custom',
  customTime: '06:45',
  repeat: 'date',
  scheduledDate: customKey,
});
assertEqual(
  getLocalDayKey(customResolved.date),
  customKey,
  'Custom time future date key preserved',
);
assertEqual(customResolved.hour, 6, 'Custom time resolves hour 6');
assertEqual(customResolved.minute, 45, 'Custom time resolves minute 45');

// Legacy weekdays still resolves cleanly without throwing
const legacyWeekdays = resolveTaskReminderDate({ timeSlot: 'morning', repeat: 'weekdays' });
assertTrue(
  legacyWeekdays.date.getDay() >= 1 && legacyWeekdays.date.getDay() <= 5,
  'Legacy weekdays still lands Mon-Fri',
);

// ── Part 1 & 2C: Structural Stability & Feature Checks ───────────────────────
const mobileRoot = path.resolve(__dirname, '..');
const taskChipSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/components/tasks/TaskChip.tsx'),
  'utf8',
);
const buttonSrc = fs.readFileSync(path.join(mobileRoot, 'src/components/ui/Button.tsx'), 'utf8');
const sheetSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/components/tasks/TaskBottomSheet.tsx'),
  'utf8',
);
const repeatSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/components/tasks/RepeatChipGroup.tsx'),
  'utf8',
);
const queriesSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/features/quests/hooks/useMissionQueries.ts'),
  'utf8',
);
const tasksScreenSrc = fs.readFileSync(path.join(mobileRoot, 'app/(app)/(tabs)/tasks.tsx'), 'utf8');

const calendarModalSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/components/tasks/CalendarModal.tsx'),
  'utf8',
);
const timeChipSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/components/tasks/TimeChipGroup.tsx'),
  'utf8',
);

assertTrue(
  !taskChipSrc.includes('Animated.createAnimatedComponent(Pressable)') &&
    !taskChipSrc.includes('style={({ pressed })'),
  'TaskChip must use native RN Pressable with static/inner-View styling',
);
assertTrue(
  !buttonSrc.includes('Animated.createAnimatedComponent(Pressable)') &&
    !buttonSrc.includes('style={({ pressed })'),
  'Button must use native RN Pressable with static/inner-View styling',
);
assertTrue(
  buttonSrc.includes('cancelAnimation(opacity)'),
  'Button LoadingPulse must cancel Reanimated repeat animation on cleanup',
);
assertTrue(
  !sheetSrc.includes('exiting={') &&
    !sheetSrc.includes('FadeOut') &&
    !sheetSrc.includes('SlideOutDown'),
  'TaskBottomSheet must not run Reanimated exiting animations inside native Modal',
);
assertTrue(
  sheetSrc.includes('keyboardShouldPersistTaps="handled"'),
  'TaskBottomSheet ScrollView must preserve taps while keyboard is open',
);
assertTrue(
  sheetSrc.includes('createTaskMutation.reset()') &&
    sheetSrc.includes('updateTaskMutation.reset()'),
  'TaskBottomSheet must reset mutation error/pending state on save failure',
);
assertTrue(
  queriesSrc.includes('withAbortTimeout') && queriesSrc.includes('.abortSignal(signal)'),
  'useMissionQueries must bound Supabase mutations with AbortController timeout',
);
assertTrue(
  queriesSrc.includes('export function useUpcomingTasks'),
  'useMissionQueries must export useUpcomingTasks for future-dated quests',
);
assertTrue(
  !repeatSrc.includes('Weekdays') &&
    repeatSrc.includes('Select Date') &&
    repeatSrc.includes('calendar-outline') &&
    !repeatSrc.includes('📅'),
  'RepeatChipGroup must replace Weekdays and emoji with vector calendar-outline Select Date chip',
);
assertTrue(
  sheetSrc.includes('<CalendarModal') &&
    calendarModalSrc.includes('buildCalendarWeeks') &&
    !calendarModalSrc.includes('DateTimePicker'),
  'TaskBottomSheet must open pure-JS CalendarModal instead of native date picker',
);
assertTrue(
  sheetSrc.includes('Phone Alarms can only trigger within 24 hours'),
  'TaskBottomSheet must show graceful helper text for future-date Phone Alarm selection',
);
assertTrue(
  tasksScreenSrc.includes('useUpcomingTasks') &&
    tasksScreenSrc.includes('<TaskSectionHeader title="UPCOMING" />'),
  'TasksScreen must render UPCOMING section for future-dated tasks',
);
assertTrue(
  !tasksScreenSrc.includes('useMissionStore()'),
  'TasksScreen must not subscribe to full useDashboardStore via useMissionStore()',
);
assertEqual(
  formatTaskTimeDisplay('14:30', 'morning'),
  'Morning',
  'Non-custom timeSlot ignores stale customTime in display formatter',
);
assertEqual(
  formatTaskTimeDisplay('14:30', 'custom'),
  '02:30 PM',
  'Custom timeSlot formats canonical 24h customTime cleanly',
);
assertTrue(
  queriesSrc.includes('syncTaskReminderMetadataIfCurrent'),
  'useMissionQueries must guard async metadata writeback with reminderSyncId',
);
assertTrue(
  !timeChipSrc.includes('⏰') && !timeChipSrc.includes('onCustomTimePress'),
  'TimeChipGroup must render 3 equal WHEN pills without the ⏰ button',
);
assertTrue(
  sheetSrc.includes('setShowTimePicker(true)') &&
    sheetSrc.includes('notificationTimeLabel') &&
    sheetSrc.includes('navigationBarTranslucent'),
  'TaskBottomSheet must host Notification custom time trigger, time label, and full-screen modal coverage',
);

console.log('✅ All Part 1 stability & Part 2 Select Date verification checks passed.');
