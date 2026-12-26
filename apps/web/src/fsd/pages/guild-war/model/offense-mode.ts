import type { LinkAutoSyncStatus } from "@/features/player-data-sync"
import { storedPreference, usePersistedSelection } from "@/shared/lib"

import type { GuildWar } from "./types"
import { attackResults } from "./war-stats"

/** Offense's mode (spec: guild-war-offense): Auto fills the war from the game file through Link,
 *  Manual is logging by hand. Saved per device. */
export type OffenseMode = "auto" | "manual"

const OFFENSE_MODE = storedPreference("guildWar", "offenseMode")
const isOffenseMode = (value: unknown): value is OffenseMode =>
  value === "auto" || value === "manual"

export function useOffenseMode() {
  return usePersistedSelection(OFFENSE_MODE, isOffenseMode, "manual")
}

/** A game file older than this gets a hint to open the game. */
const STALE_GAME_FILE_MS = 30 * 60_000

/** Quiet sync results after which Auto works as Manual (the saved choice stays Auto): Link or the
 *  file is missing, or the file's war can't be read. */
const FALLBACK_STATUSES: ReadonlySet<LinkAutoSyncStatus> = new Set([
  "notRunning",
  "noGameFile",
  "warUnreadable",
])

/** Whether the war came from the game file and has not ended by the game's clock. The API ends a war
 *  only on the next sync or Start new war, so a war past its end works as Manual. */
export function isSyncLive(war: GuildWar | null, nowMs: number): boolean {
  if (!war?.sync) return false
  const endsMs = Date.parse(war.sync.endsAt)
  return Number.isNaN(endsMs) || endsMs > nowMs
}

/**
 * How the page treats the war. `auto`: the level, tokens and used units come from the game file
 * and are read-only, wins are logged by the sync and losses shown as a count, Start new war is
 * hidden. That needs a war synced from the game and not ended yet (`liveSync`): in Auto mode on a PC
 * where Link runs, or on a device without Link (a phone shows what the PC synced). `fallback`: Auto
 * is picked but Link, the file or its war is missing, so the page works as Manual. A sync that is
 * running keeps the last settled status, so the page doesn't flip while it runs.
 */
export function offenseView({
  mode,
  linkAvailable,
  status,
  liveSync,
}: {
  mode: OffenseMode
  linkAvailable: boolean
  status: LinkAutoSyncStatus
  liveSync: boolean
}): { auto: boolean; fallback: boolean } {
  if (!linkAvailable) return { auto: liveSync, fallback: false }
  if (mode !== "auto") return { auto: false, fallback: false }
  const fallback = FALLBACK_STATUSES.has(status)
  return { auto: liveSync && !fallback, fallback }
}

/** Won and lost as the summary shows them: in Auto every token not won counts as lost, since the
 *  file only shows losses still in its battle log. */
export function warResults(war: GuildWar | null, auto: boolean) {
  const { won, lost } = attackResults(war?.attacks ?? [])
  if (!auto || !war) return { won, lost }
  return { won, lost: Math.max(lost, war.tokensUsed - won) }
}

/** Tokens the game says were used that have no attack in the log. */
export function unloggedAttacks(war: GuildWar | null): number {
  return war ? Math.max(0, war.tokensUsed - war.attacks.length) : 0
}

/** Whether the war's last sync is older than `STALE_GAME_FILE_MS`. */
export function isStaleGameFile(
  fileWrittenAt: string | undefined,
  nowMs: number
): boolean {
  if (!fileWrittenAt) return false
  const writtenMs = Date.parse(fileWrittenAt)
  return !Number.isNaN(writtenMs) && nowMs - writtenMs > STALE_GAME_FILE_MS
}

/** When the war was last confirmed from the game: the later of its last write (`sync.syncedAt`) and
 *  the last quiet sync that found it up to date (`checkedAt`), since an unchanged file writes
 *  nothing. */
export function lastSyncedAt(
  war: GuildWar | null,
  checkedAt: string | null
): string | null {
  const syncedAt = war?.sync?.syncedAt ?? null
  if (!syncedAt || !checkedAt) return syncedAt ?? checkedAt
  return Date.parse(checkedAt) > Date.parse(syncedAt) ? checkedAt : syncedAt
}
