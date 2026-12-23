import { ASCENSION_STEPS } from "@/entities/legendary-event"
import type {
  AscensionGoal,
  AscensionStep,
  LegendaryEventRun,
} from "@/entities/legendary-event"

import { forecastRuns } from "./run-forecast"
import type { ForecastInput } from "./run-forecast"
import type { RunSupply } from "./token-supply"

// "X tokens short of <step>" (REQ-252): the tokens the run tokens are spent in next would need on
// top of its supply to reach its next reward step, playing on down the plan, and whether the ad or
// bonus delivery tokens the supply leaves out cover them.

export interface TokenShortfall {
  run: LegendaryEventRun
  step: AscensionStep
  /** The fewest extra tokens this run that reach `step`, playing the plan's next tokens, plus those
   *  a what-if's ticks took that the run can't pay for (`RunSupply.overspend`). */
  tokens: number
  /** What the supply leaves out covers the gap: `ads` (Watch daily ads is off), `bonusDelivery`
   *  (Show paid options on, not planned or bought), `both` together, or `none` (short even with
   *  them, or nothing is left out). */
  coveredBy: "ads" | "bonusDelivery" | "both" | "none"
  /** Ad and bonus delivery tokens the supply leaves out (`RunSupply.unplanned`). */
  unplanned: RunSupply["unplanned"]
}

const stepOrder = (goal: AscensionGoal) =>
  goal.step === "fullyAscended"
    ? ASCENSION_STEPS.length
    : ASCENSION_STEPS.indexOf(goal.step)

/**
 * The run in progress (else the next one) falls short of its next step: how many more tokens it
 * would need (binary search over extra tokens, each played from the plan's next token on; more
 * tokens never end with fewer shards). Null once it reaches every step, when the plan has too few
 * tokens left to reach the step, or without a Now / Next run.
 */
export function tokenShortfall(
  input: ForecastInput,
  /** The plan's forecast under `input` (so the base case isn't computed twice). */
  base: ReturnType<typeof forecastRuns>
): TokenShortfall | null {
  const index = base.runs.findIndex(
    (entry) => entry.state === "now" || entry.state === "next"
  )
  const run = base.runs[index]
  if (!run) return null
  const target = run.next
  if (target.step === "fullyAscended") return null
  const { step } = target
  const usedBefore = base.runs
    .slice(0, index + 1)
    .reduce((sum, entry) => sum + entry.tokensUsed, 0)
  // Extra tokens only help while the plan has tokens for them; the run must use its whole supply.
  const most = input.tokens.length - usedBefore
  if (run.tokensLeftOver > 0 || most <= 0) return null

  const extra = fewestExtraTokens(input, index, target, most)
  if (extra === null) return null
  const { unplanned, overspend } = run.supply
  const tokens = extra + (overspend?.unpaid ?? 0)
  return {
    run: run.run,
    step,
    tokens,
    coveredBy: coveredBy(tokens, unplanned),
    unplanned,
  }
}

/** The fewest extra tokens (1..`most`) in run `index` that end it past `target`; null when even
 *  `most` don't. */
function fewestExtraTokens(
  input: ForecastInput,
  index: number,
  target: AscensionGoal,
  most: number
): number | null {
  const reaches = (extra: number) => {
    const supply = input.supply.map((entry, at) =>
      at === index ? { ...entry, total: entry.total + extra } : entry
    )
    const ended = forecastRuns({ ...input, supply }).runs[index]
    return ended !== undefined && stepOrder(ended.next) > stepOrder(target)
  }
  if (!reaches(most)) return null
  let low = 1
  let high = most
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (reaches(middle)) high = middle
    else low = middle + 1
  }
  return low
}

function coveredBy(
  tokens: number,
  unplanned: RunSupply["unplanned"]
): TokenShortfall["coveredBy"] {
  if (unplanned.ad > 0 && unplanned.ad >= tokens) return "ads"
  if (unplanned.bonusDelivery > 0 && unplanned.bonusDelivery >= tokens) {
    return "bonusDelivery"
  }
  return unplanned.ad > 0 &&
    unplanned.bonusDelivery > 0 &&
    unplanned.ad + unplanned.bonusDelivery >= tokens
    ? "both"
    : "none"
}
