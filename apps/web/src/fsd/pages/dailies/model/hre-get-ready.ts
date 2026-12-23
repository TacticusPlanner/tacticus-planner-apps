import type { GlobalValuesStorageModel } from "@workspace/game-catalog"

import { prepTokens } from "@/entities/hre-mission"
import type { HrePrepBucket, HrePrepTokens } from "@/entities/hre-mission"
import { toDailyEnergyTiers } from "@/entities/planning-setting"

/** The modes whose tokens score Hero Release Event points. */
const SCORING_MODES = ["arena", "guildRaid"] as const
type HreScoringMode = (typeof SCORING_MODES)[number]

export type TokenBuckets = Record<HreScoringMode, HrePrepBucket | null>
export type HreTokenRow = { mode: HreScoringMode; tokens: HrePrepTokens }

/** Each scoring mode's tokens on the way to the event's start. The API fills in a 0 / 0 bucket when
 *  the game sends a mode without tokens: that one is left out. */
export function toTokenRows(
  buckets: TokenBuckets,
  times: Parameters<typeof prepTokens>[1]
): HreTokenRow[] {
  return SCORING_MODES.flatMap((mode) => {
    const bucket = buckets[mode]
    return bucket && bucket.max > 0
      ? [{ mode, tokens: prepTokens(bucket, times) }]
      : []
  })
}

/** The refills players usually buy while banking energy: the ad, 25 and 50 Blackstone. */
const USUAL_REFILL = "50"

/** One "refills a day" choice: every refill up to this one, in the game's order. */
export type RefillOption = {
  /** `none`, `ad` or the Blackstone cost of the dearest refill, as it is saved. */
  key: string
  /** The energy the refills add in a day. */
  energy: number
  /** The Blackstone cost of each refill bought, cheapest first. */
  gems: readonly number[]
}

export type EnergyRules = {
  /** Energy regenerates up to this much. */
  cap: number
  refills: readonly RefillOption[]
}

/** A module-level selector over the one-record `global-values` dataset (null until it is served):
 *  the energy cap and the daily refill choices, from the planner's own energy tiers. */
export function toEnergyRules(
  records: readonly GlobalValuesStorageModel[]
): EnergyRules | null {
  const values = records[0]
  const tiers = toDailyEnergyTiers(records)
  if (!values || !tiers) return null
  const free = tiers[0]?.energy ?? 0
  const gems: number[] = []
  return {
    cap: values.maxStamina,
    refills: tiers.map(({ energy, source }) => {
      if (typeof source === "object") gems.push(source.gems)
      return {
        key:
          source === "free"
            ? "none"
            : source === "ad"
              ? "ad"
              : `${source.gems}`,
        energy: energy - free,
        gems: [...gems],
      }
    }),
  }
}

/** The saved refill choice, else the usual one, else the first. */
export function pickRefill(
  refills: readonly RefillOption[],
  saved: string | null
): RefillOption | null {
  return (
    refills.find((option) => option.key === saved) ??
    refills.find((option) => option.key === USUAL_REFILL) ??
    refills[0] ??
    null
  )
}
