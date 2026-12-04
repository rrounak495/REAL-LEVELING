/**
 * src/features/progression/engines/LevelEngine.ts
 *
 * Core mathematics for level scaling.
 * Supports infinite scaling based on a polynomial progression curve.
 */

export class LevelEngine {
  /**
   * Base XP required for Level 2 (from Level 1).
   */
  private static readonly BASE_XP = 1000;

  /**
   * The exponent that dictates how steeply the XP requirement scales.
   * E.g. 1.5 means each level requires more XP than the last in a curved manner.
   */
  private static readonly EXPONENT = 1.5;

  /**
   * Maximum level supported (supports full progression up to and beyond R8 LEGEND 151+).
   */
  public static readonly MAX_LEVEL = 200;

  /**
   * Calculates the TOTAL cumulative XP required to reach a specific level.
   * Formula: xpThresholdForLevel(level) = 100 * (level - 1) + 10 * (level - 1) * (level - 2)
   * Level 1 begins at 0 XP.
   */
  static calculateTotalXpRequiredForLevel(level: number): number {
    if (typeof level !== 'number' || isNaN(level) || level <= 1) return 0;
    const n = Math.floor(level);
    return 100 * (n - 1) + 10 * (n - 1) * (n - 2);
  }

  /**
   * Determines the current level based on total accumulated lifetime XP.
   * Closed-form inverse: n = floor((-7 + sqrt(81 + 0.4 * totalXp)) / 2)
   */
  static calculateLevelFromXp(totalXp: number): number {
    if (typeof totalXp !== 'number' || isNaN(totalXp) || totalXp <= 0) return 1;
    if (!isFinite(totalXp)) return this.MAX_LEVEL;

    const rawLevel = Math.floor((-7 + Math.sqrt(81 + 0.4 * totalXp)) / 2);
    let level = Math.max(1, rawLevel);

    // Boundary verification to ensure floating-point precision guarantees
    while (level > 1 && this.calculateTotalXpRequiredForLevel(level) > totalXp) {
      level--;
    }
    while (this.calculateTotalXpRequiredForLevel(level + 1) <= totalXp) {
      level++;
    }

    return level;
  }

  /**
   * Returns how much XP is needed to advance from the current level to next level.
   * XP to advance from level L: 100 + 20 * (L - 1)
   */
  static calculateXpForNextLevel(currentLevel: number): number {
    if (typeof currentLevel !== 'number' || isNaN(currentLevel) || currentLevel < 1) {
      currentLevel = 1;
    }
    const n = Math.floor(currentLevel);
    return 100 + 20 * (n - 1);
  }

  /**
   * Returns the progress towards the next level as a percentage (0.0 to 1.0).
   */
  static calculateProgressPercentage(totalXp: number, currentLevel: number): number {
    if (typeof totalXp !== 'number' || isNaN(totalXp) || totalXp <= 0) return 0;
    if (typeof currentLevel !== 'number' || isNaN(currentLevel) || currentLevel < 1) {
      currentLevel = 1;
    }

    const currentLevelTotalXp = this.calculateTotalXpRequiredForLevel(currentLevel);
    const xpNeededForNext = this.calculateXpForNextLevel(currentLevel);
    const xpIntoLevel = totalXp - currentLevelTotalXp;

    if (xpNeededForNext <= 0) return 1;
    return Math.max(0, Math.min(1, xpIntoLevel / xpNeededForNext));
  }
}
