import type { PlayerDataChunkDto } from "@workspace/player-data"

type LiveProgress = PlayerDataChunkDto<"live-progress">
type BattleAttempt = LiveProgress["battleAttempts"][number]

/** The most recent daily reset at or before `now` (epoch ms): the game's day turns over at 00:00 UTC. */
export function lastDailyResetAt(now: number): number {
  const date = new Date(now)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
}

/**
 * The synced battle attempts that belong to today, or none when they are a previous day's: the sync
 * flagged them stale (the Tacticus API replays the last day's counters until the player opens the game
 * after the reset), or the last sync happened before today's reset (`lastResetAt`, epoch ms). With no
 * known sync time only the flag applies.
 */
export function todaysBattleAttempts(
  liveProgress: LiveProgress | null | undefined,
  lastSyncedAt: string | null,
  lastResetAt: number
): readonly BattleAttempt[] {
  if (!liveProgress || liveProgress.battleAttemptsStale) return []
  const syncedAt = lastSyncedAt ? Date.parse(lastSyncedAt) : Number.NaN
  if (syncedAt < lastResetAt) return []
  return liveProgress.battleAttempts
}
