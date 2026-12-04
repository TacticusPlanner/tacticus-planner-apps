import type { LatestUpdate } from "@/shared/userjot"

/** A changelog post shows on Home for two weeks after it is published. */
export const WHATS_NEW_MAX_AGE_MS = 14 * 24 * 60 * 60_000

/** `?changelog=<id>` opens the post in the feedback widget (handled by the UserJot provider). */
export function whatsNewHref(updateId: string): string {
  return `?${new URLSearchParams({ changelog: updateId }).toString()}`
}

/** The newest post when Home should show it: published in the last two weeks, and neither
 *  dismissed nor opened on this device. A post without a readable date is not shown. */
export function selectWhatsNewUpdate(
  update: LatestUpdate | null | undefined,
  nowMs: number,
  dismissedId: string | undefined,
  lastOpenedId: string | null
): LatestUpdate | null {
  if (!update) return null
  if (update.id === dismissedId || update.id === lastOpenedId) return null
  const ageMs = nowMs - update.publishedAtMs
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > WHATS_NEW_MAX_AGE_MS) {
    return null
  }
  return update
}

/** The dismissed post id as stored, or undefined for anything else. */
export function parseDismissedUpdateId(stored: unknown): string | undefined {
  return typeof stored === "string" && stored.length > 0 ? stored : undefined
}
