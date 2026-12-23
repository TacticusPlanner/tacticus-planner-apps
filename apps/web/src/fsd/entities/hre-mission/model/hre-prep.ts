import { DAY_MS } from "@/shared/lib"

import type { HreCalendarEntry } from "./hre-instance"

const ARENA_DEFINITION_TYPE = "TournamentArena"
/** A Tournament Arena that ends this close to the event's start is the one to prepare from. */
const ARENA_GAP_DAYS = 2
/** Without such a Tournament Arena, preparing starts this many days before the event. */
const FALLBACK_DAYS = 3
/** The event points a campaign battle pays per energy (`campaignScorePointsStaminaMultiplier`). */
const POINTS_PER_ENERGY = 3

/** When to start preparing for an event: with the Tournament Arena just before it (`arena`), else a
 *  few days ahead. */
export type HrePrep = { startMs: number; arena: boolean }

/** The prep window of the event starting at `eventStartUtc`: it opens with the Tournament Arena that
 *  overlaps the start or ends within two days before it, else three days before the event. */
export function hrePrep(
  entries: readonly HreCalendarEntry[],
  definitionsById: ReadonlyMap<string, { type: string }>,
  eventStartUtc: string
): HrePrep {
  const eventStart = Date.parse(eventStartUtc)
  const arenaStarts = entries
    .filter(
      (entry) =>
        definitionsById.get(entry.definitionId)?.type ===
          ARENA_DEFINITION_TYPE &&
        Date.parse(entry.startUtc) < eventStart &&
        Date.parse(entry.endUtc) >= eventStart - ARENA_GAP_DAYS * DAY_MS
    )
    .map((entry) => Date.parse(entry.startUtc))
  return arenaStarts.length > 0
    ? { startMs: Math.max(...arenaStarts), arena: true }
    : { startMs: eventStart - FALLBACK_DAYS * DAY_MS, arena: false }
}

/** The energy ready for day 1 with the refills bought each day until the day before the start: on top
 *  of a full bar from today on, or on top of the energy the player saved from the day after they
 *  entered it (that day's refills are in it). Regeneration adds nothing: it stops at the cap. */
export function bankedEnergy(input: {
  held: number | null
  /** When `held` was entered (ms); null counts as now. */
  heldAtMs: number | null
  energyCap: number
  refillsPerDay: number
  nowMs: number
  eventStartMs: number
}): { days: number; energy: number } {
  const { held, nowMs } = input
  const fromMs =
    held === null ? nowMs : Math.min(input.heldAtMs ?? nowMs, nowMs)
  const daysLeft = Math.ceil((input.eventStartMs - fromMs) / DAY_MS)
  const days = Math.max(0, held === null ? daysLeft : daysLeft - 1)
  return {
    days,
    energy: (held ?? input.energyCap) + days * input.refillsPerDay,
  }
}

/** The event points an amount of energy pays in campaign raids, before any difficulty bonus. */
export const pointsForEnergy = (energy: number) => energy * POINTS_PER_ENERGY

/** The energy an amount of event points takes in campaign raids alone, to the nearest ten. */
export const energyForPoints = (points: number) =>
  Math.max(1, Math.round(points / POINTS_PER_ENERGY / 10)) * 10

/** A synced token bucket: its countdown runs from the instant it was synced. */
export type HrePrepBucket = {
  current: number
  max: number
  nextTokenInSeconds: number
  regenDelayInSeconds: number
}

/** A token bucket on the way to the event: what it holds now, what can still be spent so that it is
 *  full at the start, and what it holds then when it can't fill up in time. */
export type HrePrepTokens = {
  held: number
  max: number
  spendable: number
  atStart: number
  /** Until this instant every token can be spent and the bucket still fills up by the start. */
  freeUntilMs: number
}

/** Rolls a synced bucket forward to now, and tells how it meets the event's start. */
export function prepTokens(
  bucket: HrePrepBucket,
  times: { syncedAtMs: number; nowMs: number; eventStartMs: number }
): HrePrepTokens {
  const regenMs = bucket.regenDelayInSeconds * 1000
  const { max } = bucket
  const full = bucket.current >= max
  /** Tokens that arrive between the sync and `untilMs` when nothing is spent. */
  const arrivals = (untilMs: number) => {
    const firstMs =
      times.syncedAtMs + Math.max(0, bucket.nextTokenInSeconds) * 1000
    if (full || regenMs <= 0 || untilMs < firstMs) return 0
    return 1 + Math.floor((untilMs - firstMs) / regenMs)
  }
  const rolled = bucket.current + arrivals(times.nowMs)
  const held = full ? bucket.current : Math.min(max, rolled)
  // A bucket that filled up (or was full) starts its next countdown when a token is spent.
  const regenerated =
    held >= max && regenMs > 0
      ? Math.floor((times.eventStartMs - times.nowMs) / regenMs)
      : arrivals(times.eventStartMs) - arrivals(times.nowMs)
  return {
    held,
    max,
    spendable: Math.max(0, Math.min(held, held + regenerated - max)),
    atStart: Math.max(held, Math.min(max, held + regenerated)),
    freeUntilMs: times.eventStartMs - max * regenMs,
  }
}
