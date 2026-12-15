import { projectedPoints } from "@/entities/hre-mission"
import type { HreChain, HrePayoffRules } from "@/entities/hre-mission"
import { DAY_MS } from "@/shared/lib"

/** The end-of-event points the payoff uses: a running event's points so far stretched to the whole
 *  event at the current pace, else the points the player plans to end with (0 when not entered). */
export function payoffEndPoints(input: {
  points: number | null
  running: boolean
  startUtc: string
  endUtc: string
  nowMs: number
}): { points: number; projected: boolean } {
  const points = input.points ?? 0
  if (!input.running || input.points === null)
    return { points, projected: false }
  const startMs = Date.parse(input.startUtc)
  const totalDays = Math.max(1, (Date.parse(input.endUtc) - startMs) / DAY_MS)
  const elapsedDays = Math.ceil((input.nowMs - startMs) / DAY_MS)
  return {
    points: projectedPoints(points, elapsedDays, Math.round(totalDays)),
    projected: true,
  }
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
