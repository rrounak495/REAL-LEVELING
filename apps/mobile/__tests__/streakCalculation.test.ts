/**
 * apps/mobile/__tests__/streakCalculation.test.ts
 *
 * Standalone verification runner for Authoritative Streak Calculation Engine.
 * Imports directly from the production engine to prevent test duplication drift.
 */

import {
  StreakCalculationEngine,
  getPreviousDayString,
  getNextDayString,
} from '../src/features/streak_engine/domain/services/StreakCalculationEngine';

function verifyStreakAssert(condition: boolean, msg?: string): void {
  if (!condition) {
    throw new Error(msg || 'Assertion failed');
  }
}

console.log('⚡ Starting REAL LEVELING Authoritative Streak Calculation Test Suite...\n');

// ── Test 1: Empty history ────────────────────────────────────────────────
{
  const summary = StreakCalculationEngine.calculateStreakFromDates([], '2026-10-23');
  verifyStreakAssert(summary.currentStreak === 0, 'Empty history must have 0 current streak');
  verifyStreakAssert(summary.longestStreak === 0, 'Empty history must have 0 longest streak');
  verifyStreakAssert(summary.streakStatus === 'broken', 'Empty history status must be broken');
  verifyStreakAssert(summary.isTodayCompleted === false, 'isTodayCompleted must be false');
  verifyStreakAssert(summary.isYesterdayCompleted === false, 'isYesterdayCompleted must be false');
  console.log('✔ Test 1 Passed: Empty history correctly returns 0 streak');
}

// ── Test 2: Day 1 first completion today ──────────────────────────────────
{
  const summary = StreakCalculationEngine.calculateStreakFromDates(['2026-10-23'], '2026-10-23');
  verifyStreakAssert(summary.currentStreak === 1, 'First completion today must yield streak = 1');
  verifyStreakAssert(summary.longestStreak === 1, 'First completion longest streak must be 1');
  verifyStreakAssert(summary.streakStatus === 'active', 'Streak status must be active');
  verifyStreakAssert(summary.isTodayCompleted === true, 'isTodayCompleted must be true');
  console.log('✔ Test 2 Passed: Day 1 first completion today correctly returns streak = 1');
}

// ── Test 3: 5 consecutive days completed ending today ─────────────────────
{
  const completed = ['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23'];
  const summary = StreakCalculationEngine.calculateStreakFromDates(completed, '2026-10-23');
  verifyStreakAssert(
    summary.currentStreak === 5,
    '5 consecutive completed days must return streak = 5',
  );
  verifyStreakAssert(summary.longestStreak === 5, 'Longest streak must be 5');
  verifyStreakAssert(summary.isTodayCompleted === true, 'isTodayCompleted must be true');
  verifyStreakAssert(summary.isYesterdayCompleted === true, 'isYesterdayCompleted must be true');
  console.log('✔ Test 3 Passed: 5 consecutive days ending today correctly returns Day 5');
}

// ── Test 4: Streak Preservation (Viewing today before completing task) ────
{
  const completed = ['2026-10-18', '2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22'];
  const summary = StreakCalculationEngine.calculateStreakFromDates(completed, '2026-10-23');
  verifyStreakAssert(
    summary.currentStreak === 5,
    'Streak must be preserved at 5 before completing today',
  );
  verifyStreakAssert(summary.isTodayCompleted === false, 'Today is not yet completed');
  verifyStreakAssert(summary.isYesterdayCompleted === true, 'Yesterday was completed');
  verifyStreakAssert(summary.streakStatus === 'pending', 'Status is pending today action');
  console.log('✔ Test 4 Passed: Streak preserved at 5 days before completing today');
}

// ── Test 5: Completing today after streak was preserved ────────────────────
{
  const beforeToday = ['2026-10-18', '2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22'];
  const afterToday = [...beforeToday, '2026-10-23'];
  const summary = StreakCalculationEngine.calculateStreakFromDates(afterToday, '2026-10-23');
  verifyStreakAssert(
    summary.currentStreak === 6,
    'Completing today must advance streak from 5 to 6',
  );
  verifyStreakAssert(summary.isTodayCompleted === true, 'Today is now completed');
  verifyStreakAssert(summary.streakStatus === 'active', 'Status is now active');
  console.log('✔ Test 5 Passed: Completing today correctly increments streak to 6');
}

// ── Test 6: Genuine Missed Day Beyond Cutoff ──────────────────────────────
{
  const pastCompleted = ['2026-10-18', '2026-10-19', '2026-10-20'];
  const beforeSummary = StreakCalculationEngine.calculateStreakFromDates(
    pastCompleted,
    '2026-10-23',
  );
  verifyStreakAssert(
    beforeSummary.currentStreak === 0,
    'Missed days must result in 0 current streak before completion',
  );
  verifyStreakAssert(
    beforeSummary.longestStreak === 3,
    'Longest historical streak of 3 must be preserved',
  );
  verifyStreakAssert(beforeSummary.streakStatus === 'broken', 'Status is broken');

  const afterCompleted = [...pastCompleted, '2026-10-23'];
  const afterSummary = StreakCalculationEngine.calculateStreakFromDates(
    afterCompleted,
    '2026-10-23',
  );
  verifyStreakAssert(
    afterSummary.currentStreak === 1,
    'Completing today after missed days starts new streak of 1',
  );
  verifyStreakAssert(afterSummary.longestStreak === 3, 'Longest historical streak remains 3');
  console.log(
    '✔ Test 6 Passed: Genuine missed day resets current streak to 0, then 1 after new completion',
  );
}

// ── Test 7: Multiple tasks completed on the same day ──────────────────────
{
  const duplicateTasks = ['2026-10-22', '2026-10-23', '2026-10-23', '2026-10-23', '2026-10-23'];
  const summary = StreakCalculationEngine.calculateStreakFromDates(duplicateTasks, '2026-10-23');
  verifyStreakAssert(
    summary.currentStreak === 2,
    'Multiple tasks on same day must count as strictly 1 streak day',
  );
  verifyStreakAssert(summary.totalCompletedDays === 2, 'Total completed days must be 2');
  console.log('✔ Test 7 Passed: Multiple tasks on same day count as 1 day (streak = 2)');
}

// ── Test 8: Month Boundary Transition (Oct 31 -> Nov 1) ───────────────────
{
  const crossMonth = ['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02'];
  const summary = StreakCalculationEngine.calculateStreakFromDates(crossMonth, '2026-11-02');
  verifyStreakAssert(
    summary.currentStreak === 4,
    'Month boundary transition (Oct 31 -> Nov 1) must maintain streak',
  );
  verifyStreakAssert(
    getPreviousDayString('2026-11-01') === '2026-10-31',
    'Previous day of Nov 1 must be Oct 31',
  );
  verifyStreakAssert(
    getNextDayString('2026-10-31') === '2026-11-01',
    'Next day of Oct 31 must be Nov 1',
  );
  console.log('✔ Test 8 Passed: Month boundary transition correctly links Oct 31 and Nov 1');
}

// ── Test 9: Leap Year February Transition ─────────────────────────────────
{
  verifyStreakAssert(
    getPreviousDayString('2024-03-01') === '2024-02-29',
    'Leap year 2024 March 1 - 1 day = Feb 29',
  );
  verifyStreakAssert(
    getNextDayString('2024-02-28') === '2024-02-29',
    'Leap year 2024 Feb 28 + 1 day = Feb 29',
  );
  verifyStreakAssert(
    getNextDayString('2024-02-29') === '2024-03-01',
    'Leap year 2024 Feb 29 + 1 day = Mar 1',
  );

  verifyStreakAssert(
    getPreviousDayString('2025-03-01') === '2025-02-28',
    'Non-leap year 2025 March 1 - 1 day = Feb 28',
  );
  verifyStreakAssert(
    getNextDayString('2025-02-28') === '2025-03-01',
    'Non-leap year 2025 Feb 28 + 1 day = Mar 1',
  );
  console.log('✔ Test 9 Passed: Leap year (Feb 29) vs Non-leap year (Feb 28) verified');
}

// ── Test 10: Fallback Continuity from user_stats ──────────────────────────
{
  const summary = StreakCalculationEngine.calculateStreakFromDates(
    ['2026-10-22'],
    '2026-10-22',
    '2026-10-21',
    4,
  );
  verifyStreakAssert(
    summary.currentStreak === 5,
    'Fallback continuity correctly extends streak to 5',
  );
  console.log('✔ Test 10 Passed: Fallback continuity from user_stats verified');
}

console.log('\n🎉 ALL 10 AUTHORITATIVE STREAK CALCULATION TESTS PASSED (100% SUCCESS)!\n');
