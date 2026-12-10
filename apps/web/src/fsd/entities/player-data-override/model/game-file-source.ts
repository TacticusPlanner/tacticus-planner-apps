import type { LinkSyncState } from "../api/link-sync.api"

/** The game-file sections a view can show its source for. */
export type GameFileSection = "incursion" | "campaigns" | "onslaught"

/** When the last Link sync wrote `section`, in epoch ms, or null when it never did. */
export function gameFileSyncedAt(
  state: LinkSyncState | null | undefined,
  section: GameFileSection
): number | null {
  const entry = state?.sections.find((candidate) => candidate.name === section)
  if (!entry) return null
  const syncedAt = Date.parse(entry.syncedAt)
  return Number.isNaN(syncedAt) ? null : syncedAt
}
