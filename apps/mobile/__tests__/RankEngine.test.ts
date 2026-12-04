import {
  RankEngine,
  RankCode,
  RankTitle,
  RANK_TIERS,
} from '../src/features/progression/engines/RankEngine';

function assertStrictEqual<T>(actual: T, expected: T, message?: string) {
  if (actual !== expected) {
    throw new Error(
      message || `Assertion failed: expected ${String(expected)}, got ${String(actual)}`,
    );
  }
}

export function runRankEngineTests(): boolean {
  const boundaryCases: {
    level: number;
    expectedCode: RankCode;
    expectedTitle: RankTitle;
  }[] = [
    { level: 0, expectedCode: RankCode.R0, expectedTitle: RankTitle.UNSTARTED },
    { level: 1, expectedCode: RankCode.R1, expectedTitle: RankTitle.STARTER },
    { level: 5, expectedCode: RankCode.R1, expectedTitle: RankTitle.STARTER },
    { level: 6, expectedCode: RankCode.R2, expectedTitle: RankTitle.BUILDER },
    { level: 15, expectedCode: RankCode.R2, expectedTitle: RankTitle.BUILDER },
    { level: 16, expectedCode: RankCode.R3, expectedTitle: RankTitle.GRINDER },
    { level: 30, expectedCode: RankCode.R3, expectedTitle: RankTitle.GRINDER },
    { level: 31, expectedCode: RankCode.R4, expectedTitle: RankTitle.ACHIEVER },
    { level: 50, expectedCode: RankCode.R4, expectedTitle: RankTitle.ACHIEVER },
    { level: 51, expectedCode: RankCode.R5, expectedTitle: RankTitle.ADVANCED },
    { level: 75, expectedCode: RankCode.R5, expectedTitle: RankTitle.ADVANCED },
    { level: 76, expectedCode: RankCode.R6, expectedTitle: RankTitle.ELITE },
    { level: 105, expectedCode: RankCode.R6, expectedTitle: RankTitle.ELITE },
    { level: 106, expectedCode: RankCode.R7, expectedTitle: RankTitle.MASTER },
    { level: 150, expectedCode: RankCode.R7, expectedTitle: RankTitle.MASTER },
    { level: 151, expectedCode: RankCode.R8, expectedTitle: RankTitle.LEGEND },
    { level: 250, expectedCode: RankCode.R8, expectedTitle: RankTitle.LEGEND },
  ];

  for (const { level, expectedCode, expectedTitle } of boundaryCases) {
    const tier = RankEngine.getRankByLevel(level);
    assertStrictEqual(
      tier.code,
      expectedCode,
      `Level ${level} expected ${expectedCode} but got ${tier.code}`,
    );
    assertStrictEqual(
      tier.title,
      expectedTitle,
      `Level ${level} expected ${expectedTitle} but got ${tier.title}`,
    );
  }

  // Edge and invalid inputs
  assertStrictEqual(RankEngine.getRankByLevel(-5).code, RankCode.R0);
  assertStrictEqual(RankEngine.getRankByLevel(-5).title, RankTitle.UNSTARTED);
  assertStrictEqual(RankEngine.getRankByLevel(NaN).code, RankCode.R0);
  assertStrictEqual(RankEngine.getRankByLevel(NaN).title, RankTitle.UNSTARTED);
  assertStrictEqual(RankEngine.getRankByLevel(5.9).code, RankCode.R1);
  assertStrictEqual(RankEngine.getRankByLevel(6.1).code, RankCode.R2);

  // Exact 9 canonical tiers
  assertStrictEqual(RANK_TIERS.length, 9);

  return true;
}

// Execute tests
runRankEngineTests();
