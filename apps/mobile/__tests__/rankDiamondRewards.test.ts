import { RANK_BATCHES } from '../src/features/inventory/constants/batchDefinitions';
import { RankEngine, RANK_TIERS } from '../src/features/progression/engines/RankEngine';

export {};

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

function assertDeepEqual<T>(actual: T, expected: T, message?: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      message ??
        `Deep equality failed: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
  }
}

function assertThrows(fn: () => void, pattern: RegExp, message?: string): void {
  let threw = false;
  try {
    fn();
  } catch (err) {
    threw = true;
    const msg = err instanceof Error ? err.message : String(err);
    if (!pattern.test(msg)) {
      throw new Error(message ?? `Error message "${msg}" did not match ${String(pattern)}`);
    }
  }
  if (!threw) {
    throw new Error(message ?? 'Expected function to throw, but it succeeded');
  }
}

interface RankDefinition {
  code: string;
  name: string;
  minLevel: number;
  maxLevel: number | null;
  diamondReward: number;
}

const CANONICAL_RANK_MILESTONES: readonly RankDefinition[] = [
  { code: 'R1', name: 'Starter', minLevel: 1, maxLevel: 5, diamondReward: 5 },
  { code: 'R2', name: 'Builder', minLevel: 6, maxLevel: 15, diamondReward: 5 },
  { code: 'R3', name: 'Grinder', minLevel: 16, maxLevel: 30, diamondReward: 5 },
  { code: 'R4', name: 'Achiever', minLevel: 31, maxLevel: 50, diamondReward: 5 },
  { code: 'R5', name: 'Advanced', minLevel: 51, maxLevel: 75, diamondReward: 5 },
  { code: 'R6', name: 'Elite', minLevel: 76, maxLevel: 105, diamondReward: 5 },
  { code: 'R7', name: 'Master', minLevel: 106, maxLevel: 150, diamondReward: 5 },
  { code: 'R8', name: 'Legend', minLevel: 151, maxLevel: null, diamondReward: 5 },
];

interface LedgerEntry {
  id: string;
  userId: string;
  currencyType: 'COINS' | 'DIAMONDS' | 'GEMS';
  amount: number;
  transactionType: 'EARN' | 'SPEND' | 'ADMIN_ADJUSTMENT';
  source: string;
  sourceId: string;
  idempotencyKey: string;
  createdAt: string;
}

interface UserProgressionRow {
  userId: string;
  level: number;
  totalXp: number;
  coins: number;
  diamonds: number;
  gems: number;
  streakDays: number;
  inventoryItems: string[];
}

class RankDiamondBackendSimulator {
  users = new Map<string, UserProgressionRow>();
  ledger: LedgerEntry[] = [];
  private seq = 0;

  private insertLedgerUnique(entry: Omit<LedgerEntry, 'id' | 'createdAt'>): LedgerEntry | null {
    if (this.ledger.some((existing) => existing.idempotencyKey === entry.idempotencyKey)) {
      return null;
    }
    if (
      entry.currencyType === 'DIAMONDS' &&
      entry.source === 'rank_milestone' &&
      this.ledger.some(
        (existing) =>
          existing.userId === entry.userId &&
          existing.currencyType === 'DIAMONDS' &&
          existing.source === 'rank_milestone' &&
          existing.sourceId === entry.sourceId,
      )
    ) {
      return null;
    }

    if (entry.currencyType === 'DIAMONDS' && entry.source === 'rank_milestone') {
      assertEqual(entry.amount, 5, 'Rank milestone diamond grant must equal 5');
      assertTrue(
        CANONICAL_RANK_MILESTONES.some((r) => r.code === entry.sourceId),
        `Invalid rank milestone code: ${entry.sourceId}`,
      );
    }

    this.seq += 1;
    const created: LedgerEntry = {
      ...entry,
      id: `tx-${this.seq}`,
      createdAt: `2026-11-25T00:00:${String(this.seq).padStart(2, '0')}Z`,
    };
    this.ledger.push(created);
    return created;
  }

  signupUser(userId: string): UserProgressionRow {
    if (!this.users.has(userId)) {
      this.users.set(userId, {
        userId,
        level: 1,
        totalXp: 0,
        coins: 0,
        diamonds: 0,
        gems: 0,
        streakDays: 0,
        inventoryItems: [],
      });
    }
    this.syncUserRankDiamondRewards(userId, false);
    return this.users.get(userId)!;
  }

  seedLegacyUser(row: UserProgressionRow): void {
    this.users.set(row.userId, { ...row, inventoryItems: [...row.inventoryItems] });
  }

  syncUserRankDiamondRewards(
    userId: string,
    _isBackfill = false,
  ): {
    ranksAwarded: string[];
    alreadyClaimedCount: number;
    diamondsAwarded: number;
    newDiamonds: number;
  } {
    const user = this.users.get(userId);
    if (!user) throw new Error('User not found');

    const ranksAwarded: string[] = [];
    let alreadyClaimedCount = 0;
    let diamondsAwarded = 0;

    for (const rank of CANONICAL_RANK_MILESTONES) {
      if (user.level < rank.minLevel) {
        continue;
      }

      const inserted = this.insertLedgerUnique({
        userId,
        currencyType: 'DIAMONDS',
        amount: rank.diamondReward,
        transactionType: 'EARN',
        source: 'rank_milestone',
        sourceId: rank.code,
        idempotencyKey: `rank_diamond_${userId}_${rank.code}`,
      });

      if (inserted) {
        diamondsAwarded += rank.diamondReward;
        ranksAwarded.push(rank.code);
      } else {
        alreadyClaimedCount += 1;
      }
    }

    if (diamondsAwarded > 0) {
      user.diamonds += diamondsAwarded;
    }

    return {
      ranksAwarded,
      alreadyClaimedCount,
      diamondsAwarded,
      newDiamonds: user.diamonds,
    };
  }

  awardLevelAndRankCurrencies(
    userId: string,
    oldLevel: number,
    newLevel: number,
  ): { coinsAwarded: number; diamondsAwarded: number } {
    const user = this.users.get(userId);
    if (!user) throw new Error('User not found');
    user.level = newLevel;

    let coinsAwarded = 0;
    for (let lvl = Math.max(1, oldLevel) + 1; lvl <= newLevel; lvl++) {
      const levelCoinInserted = this.insertLedgerUnique({
        userId,
        currencyType: 'COINS',
        amount: 5,
        transactionType: 'EARN',
        source: 'level_up',
        sourceId: `level_${lvl}`,
        idempotencyKey: `level_coins_${userId}_${lvl}`,
      });
      if (levelCoinInserted) {
        coinsAwarded += 5;
      }

      const crossedRank = CANONICAL_RANK_MILESTONES.find((r) => r.minLevel === lvl);
      if (crossedRank) {
        const rankCoinInserted = this.insertLedgerUnique({
          userId,
          currencyType: 'COINS',
          amount: 10,
          transactionType: 'EARN',
          source: 'rank_milestone_coin',
          sourceId: `rank_${crossedRank.code}`,
          idempotencyKey: `rank_coins_${userId}_${crossedRank.code}`,
        });
        if (rankCoinInserted) {
          coinsAwarded += 10;
        }
      }
    }

    if (coinsAwarded > 0) {
      user.coins += coinsAwarded;
    }

    const diamondSync = this.syncUserRankDiamondRewards(userId, false);
    return {
      coinsAwarded,
      diamondsAwarded: diamondSync.diamondsAwarded,
    };
  }

  claimRankReward(
    callerUserId: string,
    targetUserId: string,
    rankCode: string,
  ): {
    success: boolean;
    alreadyClaimed?: boolean;
    error?: string;
    diamondsAwarded: number;
    newDiamonds?: number;
  } {
    if (callerUserId !== targetUserId) {
      throw new Error('Unauthorized: cannot claim rank reward for another user');
    }
    const user = this.users.get(targetUserId);
    if (!user) throw new Error('User not found');

    const rank = CANONICAL_RANK_MILESTONES.find((r) => r.code === rankCode);
    if (!rank) {
      return { success: false, error: `Unknown rank code: ${rankCode}`, diamondsAwarded: 0 };
    }
    if (user.level < rank.minLevel) {
      return {
        success: false,
        error: `Rank ${rankCode} is locked until level ${rank.minLevel}`,
        diamondsAwarded: 0,
      };
    }

    const inserted = this.insertLedgerUnique({
      userId: targetUserId,
      currencyType: 'DIAMONDS',
      amount: rank.diamondReward,
      transactionType: 'EARN',
      source: 'rank_milestone',
      sourceId: rank.code,
      idempotencyKey: `rank_diamond_${targetUserId}_${rank.code}`,
    });

    if (!inserted) {
      return {
        success: true,
        alreadyClaimed: true,
        diamondsAwarded: 0,
        newDiamonds: user.diamonds,
      };
    }

    user.diamonds += rank.diamondReward;
    return {
      success: true,
      alreadyClaimed: false,
      diamondsAwarded: rank.diamondReward,
      newDiamonds: user.diamonds,
    };
  }

  spendDiamonds(userId: string, amount: number, itemCode: string): number {
    const user = this.users.get(userId);
    if (!user) throw new Error('User not found');
    if (amount <= 0 || user.diamonds < amount) {
      throw new Error('Insufficient diamonds');
    }
    this.insertLedgerUnique({
      userId,
      currencyType: 'DIAMONDS',
      amount: -amount,
      transactionType: 'SPEND',
      source: 'shop_purchase',
      sourceId: itemCode,
      idempotencyKey: `spend_${userId}_${itemCode}_${this.seq + 1}`,
    });
    user.diamonds -= amount;
    user.inventoryItems.push(itemCode);
    return user.diamonds;
  }

  getRankMilestoneRewards(callerUserId: string, targetUserId: string) {
    if (callerUserId !== targetUserId) {
      throw new Error('Unauthorized: cannot inspect another user rank milestone rewards');
    }
    const user = this.users.get(targetUserId);
    if (!user) throw new Error('User not found');

    const claims = this.ledger.filter(
      (e) =>
        e.userId === targetUserId && e.currencyType === 'DIAMONDS' && e.source === 'rank_milestone',
    );

    const ranks = CANONICAL_RANK_MILESTONES.map((def) => {
      const claim = claims.find((c) => c.sourceId === def.code);
      const status = claim ? 'claimed' : user.level >= def.minLevel ? 'unlocked' : 'locked';
      return {
        rank_code: def.code,
        rank_name: def.name,
        min_level: def.minLevel,
        max_level: def.maxLevel,
        diamond_reward: def.diamondReward,
        status,
        claimed_at: claim ? claim.createdAt : null,
        transaction_id: claim ? claim.id : null,
      };
    });

    return {
      user_id: targetUserId,
      current_level: user.level,
      current_diamonds: user.diamonds,
      total_rank_diamonds_earned: ranks
        .filter((r) => r.status === 'claimed')
        .reduce((sum, r) => sum + r.diamond_reward, 0),
      max_rank_diamonds: 40,
      ranks,
    };
  }

  attemptDirectClientColumnWrite(isTrustedRpc: boolean, field: keyof UserProgressionRow): void {
    const protectedFields: (keyof UserProgressionRow)[] = [
      'diamonds',
      'coins',
      'gems',
      'level',
      'totalXp',
    ];
    if (!isTrustedRpc && protectedFields.includes(field)) {
      throw new Error(`Direct client update of user_progression.${String(field)} is forbidden`);
    }
  }

  reconcileAllUsers(dryRun: boolean): {
    usersProcessed: number;
    usersCredited: number;
    rewardsCreditedNow: number;
    totalDiamondsToCredit: number;
  } {
    let usersCredited = 0;
    let rewardsCreditedNow = 0;
    let totalDiamondsToCredit = 0;

    for (const [userId, user] of this.users.entries()) {
      const missing = CANONICAL_RANK_MILESTONES.filter(
        (rank) =>
          user.level >= rank.minLevel &&
          !this.ledger.some(
            (e) =>
              e.userId === userId &&
              e.currencyType === 'DIAMONDS' &&
              e.source === 'rank_milestone' &&
              e.sourceId === rank.code,
          ),
      );
      if (missing.length > 0) {
        usersCredited += 1;
        rewardsCreditedNow += missing.length;
        totalDiamondsToCredit += missing.length * 5;
        if (!dryRun) {
          this.syncUserRankDiamondRewards(userId, true);
        }
      }
    }

    return {
      usersProcessed: this.users.size,
      usersCredited,
      rewardsCreditedNow,
      totalDiamondsToCredit,
    };
  }
}

function runRankDiamondRewardTests(): void {
  // 1. Canonical definitions & frontend RankEngine / RANK_BATCHES parity
  assertEqual(RANK_BATCHES.length, 8, 'Must define exactly 8 rank batches R1..R8');
  const totalMaxRankDiamonds = RANK_BATCHES.reduce((sum, batch) => sum + batch.diamondReward, 0);
  assertEqual(totalMaxRankDiamonds, 40, 'Max rank milestone Diamonds must be 40');

  for (let i = 0; i < CANONICAL_RANK_MILESTONES.length; i++) {
    const canonical = CANONICAL_RANK_MILESTONES[i]!;
    const batch = RANK_BATCHES[i]!;
    const tier = RANK_TIERS.find((t) => t.code === canonical.code);
    assertTrue(Boolean(tier), `RankEngine must contain ${canonical.code}`);
    if (!tier) throw new Error(`Missing RankEngine tier for ${canonical.code}`);

    assertEqual(batch.code, canonical.code);
    assertEqual(batch.title, canonical.name);
    assertEqual(batch.minLevel, canonical.minLevel);
    assertEqual(batch.maxLevel, canonical.maxLevel);
    assertEqual(batch.diamondReward, 5);
    assertEqual(tier.minLevel, canonical.minLevel);
    assertEqual(tier.maxLevel, canonical.maxLevel);
    assertEqual(tier.name, canonical.name);
  }

  // 2. Boundary levels 5, 6, 15, 16, 30, 31, 50, 51, 75, 76, 105, 106, 150, 151 (+ 0, 1, 18, 250)
  const boundaryExpectations: {
    level: number;
    code: string;
    expectedDiamonds: number;
  }[] = [
    { level: 0, code: 'R0', expectedDiamonds: 0 },
    { level: 1, code: 'R1', expectedDiamonds: 5 },
    { level: 5, code: 'R1', expectedDiamonds: 5 },
    { level: 6, code: 'R2', expectedDiamonds: 10 },
    { level: 15, code: 'R2', expectedDiamonds: 10 },
    { level: 16, code: 'R3', expectedDiamonds: 15 },
    { level: 18, code: 'R3', expectedDiamonds: 15 },
    { level: 30, code: 'R3', expectedDiamonds: 15 },
    { level: 31, code: 'R4', expectedDiamonds: 20 },
    { level: 50, code: 'R4', expectedDiamonds: 20 },
    { level: 51, code: 'R5', expectedDiamonds: 25 },
    { level: 75, code: 'R5', expectedDiamonds: 25 },
    { level: 76, code: 'R6', expectedDiamonds: 30 },
    { level: 105, code: 'R6', expectedDiamonds: 30 },
    { level: 106, code: 'R7', expectedDiamonds: 35 },
    { level: 150, code: 'R7', expectedDiamonds: 35 },
    { level: 151, code: 'R8', expectedDiamonds: 40 },
    { level: 250, code: 'R8', expectedDiamonds: 40 },
  ];

  for (const b of boundaryExpectations) {
    const rank = RankEngine.getRankByLevel(b.level);
    assertEqual(rank.code, b.code, `Level ${b.level} should map to ${b.code}`);

    const sim = new RankDiamondBackendSimulator();
    sim.seedLegacyUser({
      userId: `u-lvl-${b.level}`,
      level: b.level,
      totalXp: b.level * 100,
      coins: 0,
      diamonds: 0,
      gems: 0,
      streakDays: 0,
      inventoryItems: [],
    });
    const res = sim.syncUserRankDiamondRewards(`u-lvl-${b.level}`, true);
    assertEqual(
      res.newDiamonds,
      b.expectedDiamonds,
      `Level ${b.level} (${b.code}) should receive ${b.expectedDiamonds} Diamonds`,
    );
  }

  // 3. New Level 1 user signup awards R1 immediately
  {
    const sim = new RankDiamondBackendSimulator();
    const user = sim.signupUser('new-user-1');
    assertEqual(user.diamonds, 5);
    assertEqual(sim.ledger.length, 1);
    assertEqual(sim.ledger[0]?.sourceId, 'R1');
  }

  // 4. Same-rank level ups (1->2->3->4->5) award +5 Coins/level, 0 extra Diamonds
  {
    const sim = new RankDiamondBackendSimulator();
    sim.signupUser('same-rank-user');
    for (let next = 2; next <= 5; next++) {
      const r = sim.awardLevelAndRankCurrencies('same-rank-user', next - 1, next);
      assertEqual(r.coinsAwarded, 5);
      assertEqual(r.diamondsAwarded, 0);
    }
    const user = sim.users.get('same-rank-user')!;
    assertEqual(user.diamonds, 5);
    assertEqual(user.coins, 20);
  }

  // 5. Rank boundary cross Level 5 -> 6 unlocks R2 (+5 Diamonds, +15 Coins)
  {
    const sim = new RankDiamondBackendSimulator();
    sim.signupUser('boundary-user');
    sim.awardLevelAndRankCurrencies('boundary-user', 1, 5);
    const r = sim.awardLevelAndRankCurrencies('boundary-user', 5, 6);
    assertEqual(r.coinsAwarded, 15, 'Level 5->6 gives 5 level coins + 10 rank coins');
    assertEqual(r.diamondsAwarded, 5, 'Level 5->6 unlocks R2 (+5 Diamonds)');
    assertEqual(sim.users.get('boundary-user')!.diamonds, 10);
  }

  // 6. Multi-rank jump Level 4 -> 20 unlocks R2 + R3 (+10 Diamonds, total 15)
  {
    const sim = new RankDiamondBackendSimulator();
    sim.signupUser('jump-user');
    sim.awardLevelAndRankCurrencies('jump-user', 1, 4);
    const r = sim.awardLevelAndRankCurrencies('jump-user', 4, 20);
    assertEqual(r.diamondsAwarded, 10, 'R2 + R3 = 10 Diamonds');
    assertEqual(sim.users.get('jump-user')!.diamonds, 15);
  }

  // 7. Max cap at R8 (Level 151+) = 40 Diamonds even at Level 220
  {
    const sim = new RankDiamondBackendSimulator();
    sim.signupUser('legend-user');
    sim.awardLevelAndRankCurrencies('legend-user', 1, 151);
    assertEqual(sim.users.get('legend-user')!.diamonds, 40);
    const beyond = sim.awardLevelAndRankCurrencies('legend-user', 151, 220);
    assertEqual(beyond.diamondsAwarded, 0);
    assertEqual(sim.users.get('legend-user')!.diamonds, 40);
  }

  // 8. Existing user backfill preserves Coins, Gems, non-rank Diamonds, XP, streak, inventory
  {
    const sim = new RankDiamondBackendSimulator();
    sim.seedLegacyUser({
      userId: 'rounak',
      level: 18,
      totalXp: 3600,
      coins: 120,
      diamonds: 25,
      gems: 40,
      streakDays: 14,
      inventoryItems: ['frame_shadow_monarch'],
    });
    const first = sim.reconcileAllUsers(false);
    assertEqual(first.usersCredited, 1);
    assertEqual(first.rewardsCreditedNow, 3);
    assertEqual(first.totalDiamondsToCredit, 15);

    const rounak = sim.users.get('rounak')!;
    assertEqual(rounak.diamonds, 40, '25 existing + 15 rank backfill = 40');
    assertEqual(rounak.coins, 120);
    assertEqual(rounak.gems, 40);
    assertEqual(rounak.totalXp, 3600);
    assertEqual(rounak.streakDays, 14);
    assertDeepEqual(rounak.inventoryItems, ['frame_shadow_monarch']);

    const second = sim.reconcileAllUsers(false);
    assertEqual(second.usersCredited, 0);
    assertEqual(second.rewardsCreditedNow, 0);
    assertEqual(second.totalDiamondsToCredit, 0);
    assertEqual(rounak.diamonds, 40);
  }

  // 9. Duplicate claim prevention + locked rank rejection + cross-user authorization
  {
    const sim = new RankDiamondBackendSimulator();
    sim.signupUser('alice');
    sim.awardLevelAndRankCurrencies('alice', 1, 5);

    const dup = sim.claimRankReward('alice', 'alice', 'R1');
    assertEqual(dup.success, true);
    assertEqual(dup.alreadyClaimed, true);
    assertEqual(dup.diamondsAwarded, 0);
    assertEqual(sim.users.get('alice')!.diamonds, 5);

    const locked = sim.claimRankReward('alice', 'alice', 'R2');
    assertEqual(locked.success, false);
    assertEqual(locked.diamondsAwarded, 0);

    assertThrows(() => sim.claimRankReward('mallory', 'alice', 'R1'), /Unauthorized/);
    assertThrows(() => sim.getRankMilestoneRewards('mallory', 'alice'), /Unauthorized/);
  }

  // 10. Direct client write protection on protected wallet/progression columns
  {
    const sim = new RankDiamondBackendSimulator();
    assertThrows(() => sim.attemptDirectClientColumnWrite(false, 'diamonds'), /forbidden/);
    assertThrows(() => sim.attemptDirectClientColumnWrite(false, 'coins'), /forbidden/);
    assertThrows(() => sim.attemptDirectClientColumnWrite(false, 'gems'), /forbidden/);
    assertThrows(() => sim.attemptDirectClientColumnWrite(false, 'level'), /forbidden/);
    assertThrows(() => sim.attemptDirectClientColumnWrite(false, 'totalXp'), /forbidden/);
    sim.attemptDirectClientColumnWrite(true, 'diamonds');
  }

  // 11. Read-only Inventory UI query NEVER auto-awards Diamonds when inspecting status
  {
    const sim = new RankDiamondBackendSimulator();
    sim.seedLegacyUser({
      userId: 'unlocked-unclaimed',
      level: 10,
      totalXp: 1000,
      coins: 50,
      diamonds: 0,
      gems: 0,
      streakDays: 0,
      inventoryItems: [],
    });
    const beforeLedgerCount = sim.ledger.length;
    const summary = sim.getRankMilestoneRewards('unlocked-unclaimed', 'unlocked-unclaimed');
    assertEqual(sim.ledger.length, beforeLedgerCount, 'Viewing inventory must not write ledger');
    assertEqual(sim.users.get('unlocked-unclaimed')!.diamonds, 0);
    assertEqual(summary.total_rank_diamonds_earned, 0);
    assertEqual(summary.max_rank_diamonds, 40);
    assertEqual(summary.ranks[0]?.status, 'unlocked');
    assertEqual(summary.ranks[1]?.status, 'unlocked');
    assertEqual(summary.ranks[2]?.status, 'locked');
  }

  // 12. Spending earned Diamonds does NOT cause backfill to re-grant already-claimed ranks
  {
    const sim = new RankDiamondBackendSimulator();
    sim.signupUser('spender');
    sim.awardLevelAndRankCurrencies('spender', 1, 18);
    const remaining = sim.spendDiamonds('spender', 10, 'avatar_pack_1');
    assertEqual(remaining, 5);
    const rec = sim.reconcileAllUsers(false);
    assertEqual(rec.rewardsCreditedNow, 0);
    assertEqual(sim.users.get('spender')!.diamonds, 5);
  }

  // 13. Concurrent multi-user batch reconciliation preserves already-partially-claimed users
  {
    const sim = new RankDiamondBackendSimulator();
    sim.signupUser('partial-user'); // has R1 (5 Diamonds)
    sim.users.get('partial-user')!.level = 32; // manually jumped without grant (R2, R3, R4 missing)
    sim.seedLegacyUser({
      userId: 'clean-user',
      level: 12,
      totalXp: 1200,
      coins: 80,
      diamonds: 0,
      gems: 5,
      streakDays: 3,
      inventoryItems: [],
    });
    const rec = sim.reconcileAllUsers(false);
    assertEqual(rec.usersCredited, 2);
    assertEqual(rec.rewardsCreditedNow, 5, '3 missing (R2..R4) + 2 missing (R1..R2)');
    assertEqual(sim.users.get('partial-user')!.diamonds, 20);
    assertEqual(sim.users.get('clean-user')!.diamonds, 10);
  }

  console.log(
    '✅ All Rank-Based Diamond Reward tests passed (18 boundary levels + 13 security/economy suites).',
  );
}

runRankDiamondRewardTests();
