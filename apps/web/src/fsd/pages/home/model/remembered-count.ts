import { readPreference, storedPreference, writePreference } from "@/shared/lib"

/**
 * Counts Home showed last time on this device, so a loading placeholder can take about the room
 * the loaded content will (a per-device convenience: a wrong guess only costs a small shift).
 */
export const homeRememberedCounts = {
  /** Live events in Right now; before the first count, two tiles. */
  liveEvents: {
    preference: storedPreference("home", "liveEventCount"),
    fallback: 2,
    max: 6,
  },
  /** Token rings in Right now; before the first count, the one-line loading text (a device that
   *  has never synced shows a one-line empty state, and must not shrink from a row of rings). */
  tokens: {
    preference: storedPreference("home", "tokenCount"),
    fallback: 0,
    max: 5,
  },
  /** Upcoming events (all of them, before "Show more"); before the first count, a full card with
   *  "Show more" under it, as most players see. */
  upcomingEvents: {
    preference: storedPreference("home", "upcomingEventCount"),
    fallback: 6,
    max: 20,
  },
  /** Daily raids' locations for today; 0 for a one-line message (no goals, nothing to farm). */
  raidLocations: {
    preference: storedPreference("home", "raidLocationCount"),
    fallback: 6,
    max: 20,
  },
  /** Projects in Your projects; before the first count, the Default project alone. */
  projects: {
    preference: storedPreference("home", "projectCount"),
    fallback: 1,
    max: 20,
  },
} as const

type RememberedCount =
  (typeof homeRememberedCounts)[keyof typeof homeRememberedCounts]

export function rememberedCount({
  preference,
  fallback,
  max,
}: RememberedCount) {
  const stored = readPreference(preference)
  return typeof stored === "number" &&
    Number.isInteger(stored) &&
    stored >= 0 &&
    stored <= max
    ? stored
    : fallback
}

export function rememberCount(
  { preference, max }: RememberedCount,
  count: number
) {
  writePreference(preference, Math.min(count, max))
}

/** What a list card's loading placeholder draws for `count` items: as many rows as the card shows
 *  before "Show more" (`limit`), and the "Show more" button when the rest is hidden behind it. */
export function listSkeletonShape(
  count: number,
  limit: number
): { rows: number; more: boolean } {
  return { rows: Math.min(count, limit), more: count > limit }
}
