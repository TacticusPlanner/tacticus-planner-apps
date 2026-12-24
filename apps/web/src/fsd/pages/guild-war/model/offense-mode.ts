import type { LinkAutoSyncStatus } from "@/features/player-data-sync"
import { storedPreference, usePersistedSelection } from "@/shared/lib"

import type { GuildWar } from "./types"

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

/** Quiet sync results after which Auto works as Manual (the saved choice stays Auto). */
const FALLBACK_STATUSES: ReadonlySet<LinkAutoSyncStatus> = new Set([
  "notRunning",
  "noGameFile",
])

/**
 * How the page treats the war. `auto`: the level, tokens and used units come from the game file
 * and are read-only, wins are logged by the sync and losses shown as a count, Start new war is
 * hidden. That is Auto mode on a PC where Link runs, or any synced war on a device without Link
 * (a phone shows what the PC synced). `fallback`: Auto is picked but Link or the file is missing,
 * so the page works as Manual.
 */
export function offenseView({
  mode,
  linkAvailable,
  status,
  synced,
}: {
  mode: OffenseMode
  linkAvailable: boolean
  status: LinkAutoSyncStatus
  synced: boolean
}): { auto: boolean; fallback: boolean } {
  if (!linkAvailable) return { auto: synced, fallback: false }
  if (mode !== "auto") return { auto: false, fallback: false }
  const fallback = FALLBACK_STATUSES.has(status)
  return { auto: !fallback, fallback }
}

/** Won and lost as the summary shows them: in Auto every token not won counts as lost, since the
 *  file only shows losses still in its battle log. */
export function warResults(war: GuildWar | null, auto: boolean) {
  const attacks = war?.attacks ?? []
  const won = attacks.filter((attack) => attack.result === "won").length
  const lost = attacks.filter((attack) => attack.result === "lost").length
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
