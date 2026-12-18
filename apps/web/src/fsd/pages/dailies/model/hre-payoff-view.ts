import type { TFunction } from "i18next"

import { projectedPoints } from "@/entities/hre-mission"
import type { HreChain, HrePayoffRules } from "@/entities/hre-mission"
import { DAY_MS } from "@/shared/lib"

/** The end-of-event points the payoff uses. A running event stretches the points so far to the
 *  whole event at the current pace; before any are entered it uses the planned points unprojected.
 *  An upcoming event uses the planned points, a past one the last points entered (else the plan);
 *  0 when nothing is entered. The plan is kept apart so it never reads as points already earned. */
export function payoffEndPoints(input: {
  points: number | null
  target: number | null
  status: "running" | "upcoming" | "past"
  startUtc: string
  endUtc: string
  nowMs: number
}): { points: number; projected: boolean } {
  const planned = input.target ?? 0
  if (input.status === "upcoming") return { points: planned, projected: false }
  if (input.points === null) return { points: planned, projected: false }
  if (input.status === "past") return { points: input.points, projected: false }
  const startMs = Date.parse(input.startUtc)
  const totalDays = Math.max(1, (Date.parse(input.endUtc) - startMs) / DAY_MS)
  const elapsedDays = Math.ceil((input.nowMs - startMs) / DAY_MS)
  return {
    points: projectedPoints(input.points, elapsedDays, Math.round(totalDays)),
    projected: true,
  }
}

/** The whole typed value as a whole number from 0 ("1e4" is 10,000), or null when the field is
 *  empty or holds anything else ("10.5", "-3"). */
export function parseWhole(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === "") return null
  const parsed = Number(trimmed)
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null
}

/** A chain's name; an id the locale doesn't know shows as is. */
export function chainName(t: TFunction<"hre">, id: string): string {
  return t(`payoff.chains.${id}` as never, { defaultValue: id })
}

/** A chain's next mission after `done` missions (its 1-based number), or null once every mission
 *  is done. */
export function chainNextMission(chain: HreChain, done: number) {
  const index = Math.max(0, Math.min(done, chain.missions.length))
  const mission = chain.missions[index]
  return mission ? { number: index + 1, mission } : null
}

/** The next crate after `opened` crates: its 1-based number, cost and shards, and the currency still
 *  missing for it when the held currency is known; null once every crate is open. */
export function nextCrate(
  chests: HrePayoffRules["chests"],
  opened: number,
  held: number | null
) {
  const chest = chests[opened]
  if (!chest) return null
  return {
    number: opened + 1,
    cost: chest.cost,
    shards: chest.shards,
    missing: held === null ? null : Math.max(0, chest.cost - held),
  }
}
