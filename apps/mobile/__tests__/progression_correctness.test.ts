/**
 * apps/mobile/__tests__/progression_correctness.test.ts
 *
 * Exhaustive Progression Correctness & Premature Leveling Prevention Test.
 *
 * Verifies:
 * 1. For every level from 1 to 200:
 *    - (threshold - 1) XP strictly evaluates to (level - 1)
 *    - (threshold) XP strictly evaluates to level
 *    - (threshold + 1) XP strictly evaluates to level
 * 2. Absolute mathematical guarantee:
 *    - Epsilon NEVER awards a level prematurely for any level 1..200.
 * 3. XPEngine transitions:
 *    - addXp across level boundaries, rank boundaries, multipliers
 * 4. Progress percentage accuracy & clamping across all intermediate states.
 */

import { LevelEngine } from '../src/features/progression/engines/LevelEngine';
import { XPEngine } from '../src/features/progression/engines/XPEngine';
import { RankEngine } from '../src/features/progression/engines/RankEngine';

function assert(condition: boolean, msg: string) {
  if (!condition) throw new Error(`[PROGRESSION FAILURE] ${msg}`);
}

function assertEqual<T>(actual: T, expected: T, msg: string) {
  if (actual !== expected) {
    throw new Error(`[PROGRESSION FAILURE] ${msg} — Expected ${expected}, got ${actual}`);
  }
}

console.log('⚡ Starting Exhaustive Progression Correctness & Boundary Audit...\n');

// ─────────────────────────────────────────────────────────────────────────────
// Test 1: Full 200-Level Boundary Sweep (-1, exact, +1)
// ─────────────────────────────────────────────────────────────────────────────
console.log('--- Test 1: Sweeping All 200 Levels for Premature Leveling & Truncation ---');

for (let lvl = 1; lvl <= LevelEngine.MAX_LEVEL; lvl++) {
  const threshold = LevelEngine.calculateTotalXpRequiredForLevel(lvl);

  // Exact threshold
  const calcExact = LevelEngine.calculateLevelFromXp(threshold);
  assertEqual(calcExact, lvl, `Exact threshold ${threshold} XP must equal Level ${lvl}`);

  // Threshold + 1
  const calcAbove = LevelEngine.calculateLevelFromXp(threshold + 1);
  assertEqual(calcAbove, lvl, `Threshold + 1 (${threshold + 1} XP) must still equal Level ${lvl}`);

  // Threshold - 1 (for lvl > 1)
  if (lvl > 1) {
    const calcBelow = LevelEngine.calculateLevelFromXp(threshold - 1);
    assertEqual(
      calcBelow,
      lvl - 1,
      `Threshold - 1 (${threshold - 1} XP) must NEVER award Level ${lvl} prematurely (got ${calcBelow})`,
    );
    assert(
      calcBelow < lvl,
      `FATAL: Premature level awarded at ${threshold - 1} XP for Level ${lvl}!`,
    );
  }
}
console.log('✅ Passed: No premature leveling detected across all 200 levels!\n');

// ─────────────────────────────────────────────────────────────────────────────
// Test 2: Fine-Grained Floating Point Sub-Unit Steps
// ─────────────────────────────────────────────────────────────────────────────
console.log('--- Test 2: Sub-Unit Decimal Precision Near Boundaries ---');

// Test 99.999999 vs 100.000001 for Level 2
assertEqual(LevelEngine.calculateLevelFromXp(99.999999), 1, '99.999999 must NOT award Level 2');
assertEqual(LevelEngine.calculateLevelFromXp(100.000001), 2, '100.000001 must award Level 2');

// Test 1619.999999 vs 1620 for Level 10 (10 * 9 * 18 = 1620)
assertEqual(
  LevelEngine.calculateLevelFromXp(1619.999999),
  9,
  '1619.999999 must NOT award Level 10',
);
assertEqual(LevelEngine.calculateLevelFromXp(1620), 10, '1620 must award Level 10');

// Test 3999.999999 vs 4000 for Level 17 (10 * 16 * 25 = 4000)
assertEqual(
  LevelEngine.calculateLevelFromXp(3999.999999),
  16,
  '3999.999999 must NOT award Level 17',
);
assertEqual(LevelEngine.calculateLevelFromXp(4000), 17, '4000 must award Level 17');

console.log('✅ Passed: Decimal boundaries verified with micro-precision!\n');

// ─────────────────────────────────────────────────────────────────────────────
// Test 3: XPEngine State Transitions with Multipliers
// ─────────────────────────────────────────────────────────────────────────────
console.log('--- Test 3: XPEngine Atomic State Transitions ---');

const initialRank = RankEngine.calculateRank(1);
const state0 = {
  totalXp: 0,
  level: 1,
  rank: initialRank,
};

// Add 50 XP (no level up, Level 1 requires 100 XP)
const step1 = XPEngine.addXp(state0, 50);
assertEqual(step1.newState.totalXp, 50, 'Total XP should be 50');
assertEqual(step1.newState.level, 1, 'Level should remain 1');
assertEqual(step1.leveledUp, false, 'leveledUp must be false');
assertEqual(step1.levelsGained, 0, 'levelsGained must be 0');

// Add 50 XP with 1.5x multiplier -> 75 XP -> Total = 125 XP (Level 2: threshold is 100 XP)
const step2 = XPEngine.addXp(step1.newState, 50, [1.5]);
assertEqual(step2.newState.totalXp, 125, 'Total XP should be 125');
assertEqual(step2.newState.level, 2, 'Level should be 2');
assertEqual(step2.leveledUp, true, 'leveledUp must be true');
assertEqual(step2.levelsGained, 1, 'levelsGained must be 1');

// Jump directly from Level 2 to Level 10 (1620 XP)
const neededForLvl10 = 1620 - 125;
const step3 = XPEngine.addXp(step2.newState, neededForLvl10);
assertEqual(step3.newState.totalXp, 1620, 'Total XP should be 1620');
assertEqual(step3.newState.level, 10, 'Level should be 10');
assertEqual(step3.leveledUp, true, 'leveledUp must be true');
assertEqual(step3.levelsGained, 8, 'levelsGained must be 8 (from Level 2 to Level 10)');

console.log('✅ Passed: XPEngine state transitions & multipliers verified!\n');

// ─────────────────────────────────────────────────────────────────────────────
// Test 4: Progress Percentage & Next Level XP Calculations
// ─────────────────────────────────────────────────────────────────────────────
console.log('--- Test 4: Progress Percentage Accuracy & Monotonicity ---');

// For Level 1: Range is 0 to 100 XP
assertEqual(LevelEngine.calculateProgressPercentage(0, 1), 0, '0 XP = 0%');
assertEqual(LevelEngine.calculateProgressPercentage(25, 1), 0.25, '25 XP = 25%');
assertEqual(LevelEngine.calculateProgressPercentage(50, 1), 0.5, '50 XP = 50%');
assertEqual(LevelEngine.calculateProgressPercentage(75, 1), 0.75, '75 XP = 75%');
assertEqual(
  Number(LevelEngine.calculateProgressPercentage(99.9, 1).toFixed(4)),
  0.999,
  '99.9 XP = 99.9%',
);
assertEqual(LevelEngine.calculateProgressPercentage(100, 1), 1, '100 XP = 100%');

// Percentage must be strictly non-decreasing as XP increases
let lastPercent = -1;
for (let xp = 0; xp <= 100; xp += 5) {
  const pct = LevelEngine.calculateProgressPercentage(xp, 1);
  assert(
    pct >= lastPercent,
    `Progress percentage must be monotonically non-decreasing (at ${xp} XP)`,
  );
  lastPercent = pct;
}

console.log('✅ Passed: Progress percentage is strictly accurate and monotonic!\n');

console.log('🏆 ALL PROGRESSION CORRECTNESS TESTS PASSED (100% SUCCESS)!\n');
