import { validateUserContent } from '../src/utils/moderation';

function assertStrictEqual<T>(actual: T, expected: T, message?: string) {
  if (actual !== expected) {
    throw new Error(
      message || `Assertion failed: expected ${String(expected)}, got ${String(actual)}`,
    );
  }
}

export function runModerationTests(): boolean {
  // ── 1. Allowed Fitness & Workout Phrases (Must NEVER be blocked) ───────────
  const allowedPhrases = [
    'Bench press 225 lbs for 5 reps',
    'Hit squats ass to grass today, incredible depth',
    'Pushed straight to failure on the last set of pull-ups',
    'Insane shoulder pump during today workout',
    'Dripping in sweat after 100 burpees',
    'Set a new PR on deadlift: 405 lbs!',
    'Clean and power snatch form looking sharp',
    'That was a badass training session',
    'Kickass effort from everyone in the guild',
    'You killed it on the leaderboard today',
    'Killer workout with the squad',
    'Classic routine with solid mass gains',
    'Passed my personal best by 10 reps',
    'Practicing the snatch grip high pull',
    'Leg day was tough, my ass is sore',
  ];

  for (const phrase of allowedPhrases) {
    const result = validateUserContent(phrase);
    assertStrictEqual(
      result.isValid,
      true,
      `Allowed workout phrase was falsely flagged: "${phrase}" (error: ${result.error})`,
    );
  }

  // ── 2. Prohibited Profanity & Harassment (Must ALWAYS be blocked) ─────────
  const prohibitedPhrases = [
    'fuck you',
    'this is pure shit',
    'you are a bitch',
    'stop being an asshole',
    'what a dumbass',
    'shut up you retard',
    'kys loser',
    'go kill yourself',
    'kill yourself now',
    'what a cunt',
  ];

  for (const phrase of prohibitedPhrases) {
    const result = validateUserContent(phrase);
    assertStrictEqual(result.isValid, false, `Prohibited phrase was NOT flagged: "${phrase}"`);
    assertStrictEqual(
      typeof result.error,
      'string',
      `Flagged phrase must return a descriptive error message: "${phrase}"`,
    );
  }

  // ── 3. Obfuscation & Leetspeak Evasion (Must be caught) ───────────────────
  const obfuscatedPhrases = [
    'f.u.c.k this',
    'f_u_c_k you',
    'what a b!tch',
    'piece of sh!t',
    'fuuuuuck that',
    'you a$$hole',
    'k.y.s',
  ];

  for (const phrase of obfuscatedPhrases) {
    const result = validateUserContent(phrase);
    assertStrictEqual(result.isValid, false, `Obfuscated evasion was NOT flagged: "${phrase}"`);
  }

  // ── 4. Edge Cases ────────────────────────────────────────────────────────
  assertStrictEqual(validateUserContent('').isValid, true, 'Empty string should be valid');
  assertStrictEqual(validateUserContent('   ').isValid, true, 'Whitespace-only should be valid');
  assertStrictEqual(validateUserContent(null).isValid, true, 'null should be valid');
  assertStrictEqual(validateUserContent(undefined).isValid, true, 'undefined should be valid');
  assertStrictEqual(
    validateUserContent('!!! ??? ... ,,,').isValid,
    true,
    'Punctuation only should be valid',
  );
  assertStrictEqual(
    validateUserContent('12345 67890').isValid,
    true,
    'Numbers only should be valid',
  );

  return true;
}

// Execute tests
runModerationTests();
console.log('All moderation tests passed successfully!');
