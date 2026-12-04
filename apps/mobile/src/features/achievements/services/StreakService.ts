/**
 * src/features/achievements/services/StreakService.ts
 *
 * Streak management is now fully server-authoritative.
 * The client relies on the `record_daily_activity` RPC invoked by `RewardOrchestrator`
 * or `MissionCompletionService` to calculate and return the streak.
 */
export class StreakService {
  // Client-side stat mutation has been completely removed to prevent spoofing.
}
