import {
  INTERSTITIAL_COOLDOWN_MS,
  INTERSTITIAL_MAX_IMPRESSIONS_PER_SESSION,
} from './adConfigLogic';

export type RankInterstitialPlacement = 'rank_leaderboard_action_exit' | 'rank_friend_profile_exit';

export interface InterstitialFrequencyConfig {
  cooldownMs: number;
  maxImpressionsPerSession: number;
}

export type InterstitialBlockReason =
  | 'session_cap_reached'
  | 'cooldown_active'
  | 'already_showing'
  | 'battle_active'
  | 'consent_not_ready'
  | 'app_not_active'
  | 'ad_not_loaded';

/**
 * Pure deterministic controller enforcing interstitial frequency caps & safety gates.
 */
export class InterstitialFrequencyController {
  private lastShownAtMs: number | null = null;
  private impressionsThisSession = 0;

  constructor(
    private readonly config: InterstitialFrequencyConfig = {
      cooldownMs: INTERSTITIAL_COOLDOWN_MS,
      maxImpressionsPerSession: INTERSTITIAL_MAX_IMPRESSIONS_PER_SESSION,
    },
  ) {}

  canShow(
    nowMs: number,
    runtimeFlags?: {
      isShowing?: boolean;
      isBattleActive?: boolean;
      isAppActive?: boolean;
      isConsentReady?: boolean;
      isAdLoaded?: boolean;
    },
  ): { allowed: true } | { allowed: false; reason: InterstitialBlockReason } {
    if (runtimeFlags?.isShowing) {
      return { allowed: false, reason: 'already_showing' };
    }
    if (runtimeFlags?.isBattleActive) {
      return { allowed: false, reason: 'battle_active' };
    }
    if (runtimeFlags?.isAppActive === false) {
      return { allowed: false, reason: 'app_not_active' };
    }
    if (runtimeFlags?.isConsentReady === false) {
      return { allowed: false, reason: 'consent_not_ready' };
    }
    if (this.impressionsThisSession >= this.config.maxImpressionsPerSession) {
      return { allowed: false, reason: 'session_cap_reached' };
    }
    if (this.lastShownAtMs !== null && nowMs - this.lastShownAtMs < this.config.cooldownMs) {
      return { allowed: false, reason: 'cooldown_active' };
    }
    if (runtimeFlags?.isAdLoaded === false) {
      return { allowed: false, reason: 'ad_not_loaded' };
    }
    return { allowed: true };
  }

  recordImpression(nowMs: number): void {
    this.impressionsThisSession += 1;
    this.lastShownAtMs = nowMs;
  }

  getImpressionsCount(): number {
    return this.impressionsThisSession;
  }

  getLastShownAtMs(): number | null {
    return this.lastShownAtMs;
  }

  resetSession(): void {
    this.impressionsThisSession = 0;
    this.lastShownAtMs = null;
  }
}
