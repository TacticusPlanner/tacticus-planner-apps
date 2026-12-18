import {
  HRE_BONUS_PER_PAYOUT,
  HRE_DAILY_PAYOUTS,
  HRE_EVENT_WEEKS,
  HRE_LARGEST_BUNDLE,
  HRE_PASS_DAILY,
  HRE_PASS_DAYS,
  HRE_PASS_INSTANT,
} from "./hre-reward-tables"
import type { HreBracket, HreStep } from "./hre-rules"

/** How much the player spends on the event: nothing, the week 1 pass and Bonus Delivery (about
 *  $26), or every pass, delivery, Premium Battle Pass and the largest bundle each week ($100+). */
export const HRE_PRESETS = ["free", "light", "heavy"] as const
export type HrePreset = (typeof HRE_PRESETS)[number]

/** The leaderboard rank the player expects to hold; null is outside every listed rank. */
export const HRE_RANK_PICKS = [1, 100, 1000, 10000, 25000, null] as const
export type HreRankPick = (typeof HRE_RANK_PICKS)[number]

/** One mission of a 1.45 chain: its currency and tasks. */
type HreChainMission = {
  currency: number
  tasks: readonly {
    name: string
    target: number
    parameters: Readonly<Record<string, string>>
  }[]
}

/** One 1.45 mission chain; premium chains come with the event pass of their week. */
export type HreChain = {
  id: string
  premium: boolean
  /** The pass week of a premium chain (1 or 2); null for a free chain. */
  week: number | null
  missions: readonly HreChainMission[]
}

/** The served rules of a 1.45 event. */
export type HrePayoffRules = {
  /** Event points threshold → cumulative milestone currency. */
  milestones: readonly { points: number; cumulative: number }[]
  brackets: readonly HreBracket[]
  /** Crates in shop order: cost and shards. */
  chests: readonly { cost: number; shards: number }[]
  chains: readonly HreChain[]
  /** The Battle Pass daily currency per difficulty. */
  battlePassDaily: readonly number[]
  /** The currency of a weekly Premium Battle Pass mission. */
  battlePassWeeklyPremium: number
  /** Rarity steps with cumulative shards from a Common unlock. */
  steps: readonly HreStep[]
}

type HrePayoffSourceId =
  | "milestones"
  | "chains"
  | "battlePass"
  | "dailyPayouts"
  | "leaderboardChests"
  | "premiumPass"
  | "bonusDelivery"
  | "premiumBattlePass"
  | "bundles"

export type HrePayoff = {
  points: number
  bracket: HreBracket
  /** Currency by source, every source listed (0 when it pays nothing). */
  sources: readonly { id: HrePayoffSourceId; currency: number }[]
  currency: number
  /** Crates opened, their cost and shards. */
  crates: number
  spent: number
  crateShards: number
  /** Shards from both leaderboard chests. */
  chestShards: number
  shards: number
  /** The highest step reached, or null before the unlock. */
  reached: HreStep | null
  /** The next step and the shards still missing for it, or null at the last step. */
  next: { step: HreStep; shards: number } | null
}

/** The bracket a rank pick falls in; null uses the lowest bracket. */
export function bracketForPick(
  brackets: readonly HreBracket[],
  rank: HreRankPick
): HreBracket {
  const last = brackets.at(-1)
  if (!last) throw new Error("An HRE needs leaderboard brackets.")
  if (rank === null) return last
  return brackets.find((bracket) => rank <= bracket.upTo) ?? last
}

/** The steps a hero of this starting rarity can reach: its unlock and every step after it. */
function payoffSteps(
  rules: Pick<HrePayoffRules, "steps">,
  startRarity: string | null
): readonly HreStep[] {
  const index = rules.steps.findIndex((step) => step.unlockFor === startRarity)
  return rules.steps.slice(Math.max(index, 0))
}

const sum = (values: readonly number[]) =>
  values.reduce((total, value) => total + value, 0)

const chainCurrency = (chain: HreChain) =>
  sum(chain.missions.map((mission) => mission.currency))

/** The weeks of passes and deliveries a preset buys. */
function weeksBought(preset: HrePreset): number {
  return preset === "free" ? 0 : preset === "light" ? 1 : HRE_EVENT_WEEKS
}

/**
 * Where the event ends for the featured hero: every currency source for `points` at the end of the
 * event, the rank pick and the preset, the crates that currency opens in shop order, and the step
 * their shards plus the leaderboard chests' shards reach. The free chains count in full (they fill
 * from normal play).
 */
export function hrePayoff(
  rules: HrePayoffRules,
  input: { points: number; rank: HreRankPick; preset: HrePreset },
  startRarity: string | null
): HrePayoff {
  const { points, preset } = input
  const bracket = bracketForPick(rules.brackets, input.rank)
  const weeks = weeksBought(preset)
  let milestones = 0
  let milestonesReached = 0
  for (const milestone of rules.milestones) {
    if (points < milestone.points) break
    milestones = milestone.cumulative
    milestonesReached += 1
  }
  const freeChains = rules.chains.filter((chain) => !chain.premium)
  const passChains = rules.chains.filter(
    (chain) => chain.premium && (chain.week ?? 1) <= weeks
  )
  const days = HRE_DAILY_PAYOUTS
  const chains = sum(freeChains.map(chainCurrency))
  const battlePass = sum(rules.battlePassDaily) * days
  const dailyPayouts = bracket.daily * days
  const leaderboardChests = bracket.week1.currency + bracket.week2.currency
  const premiumPass =
    weeks * (HRE_PASS_INSTANT + HRE_PASS_DAILY * HRE_PASS_DAYS) +
    sum(passChains.map(chainCurrency))
  const premiumBattlePass =
    preset === "heavy" ? rules.battlePassWeeklyPremium * HRE_EVENT_WEEKS : 0
  // Every currency payout of the event (milestones, missions of the free and unlocked pass chains,
  // Battle Pass dailies, daily payouts, chests), shared evenly between the weeks; each week's
  // delivery adds to that week's payouts. A locked pass chain's missions pay nothing.
  const payouts =
    milestonesReached +
    sum([...freeChains, ...passChains].map((chain) => chain.missions.length)) +
    rules.battlePassDaily.length * days +
    days +
    HRE_EVENT_WEEKS
  const bonusDelivery = Math.round(
    (payouts * HRE_BONUS_PER_PAYOUT * weeks) / HRE_EVENT_WEEKS
  )
  const bundles = preset === "heavy" ? HRE_LARGEST_BUNDLE * HRE_EVENT_WEEKS : 0
  const sources: HrePayoff["sources"] = [
    { id: "milestones", currency: milestones },
    { id: "chains", currency: chains },
    { id: "battlePass", currency: battlePass },
    { id: "dailyPayouts", currency: dailyPayouts },
    { id: "leaderboardChests", currency: leaderboardChests },
    { id: "premiumPass", currency: premiumPass },
    { id: "bonusDelivery", currency: bonusDelivery },
    { id: "premiumBattlePass", currency: premiumBattlePass },
    { id: "bundles", currency: bundles },
  ]
  const currency = sum(sources.map((source) => source.currency))
  let crates = 0
  let spent = 0
  let crateShards = 0
  for (const chest of rules.chests) {
    if (spent + chest.cost > currency) break
    crates += 1
    spent += chest.cost
    crateShards += chest.shards
  }
  const chestShards = bracket.week1.shards + bracket.week2.shards
  const shards = crateShards + chestShards
  const steps = payoffSteps(rules, startRarity)
  const reached = steps.filter((step) => step.shards <= shards).at(-1) ?? null
  const nextStep = steps.find((step) => step.shards > shards)
  return {
    points,
    bracket,
    sources,
    currency,
    crates,
    spent,
    crateShards,
    chestShards,
    shards,
    reached,
    next: nextStep
      ? { step: nextStep, shards: nextStep.shards - shards }
      : null,
  }
}

/**
 * For each step the hero can reach, the fewest end-of-event points whose payoff reaches it at this
 * rank and preset (points only change the milestones, so the milestone thresholds are the
 * candidates), or null when even every milestone falls short.
 */
export function hrePointsNeeded(
  rules: HrePayoffRules,
  input: { rank: HreRankPick; preset: HrePreset },
  startRarity: string | null
): { step: HreStep; points: number | null }[] {
  const candidates = [
    0,
    ...rules.milestones.map((milestone) => milestone.points),
  ]
  const shardsAt = candidates.map(
    (points) => hrePayoff(rules, { ...input, points }, startRarity).shards
  )
  return payoffSteps(rules, startRarity).map((step) => {
    const index = shardsAt.findIndex((shards) => shards >= step.shards)
    return { step, points: index < 0 ? null : (candidates[index] ?? null) }
  })
}

/** The end-of-event points at the current pace: the points so far over the days elapsed (at least
 *  one), stretched to the whole event. */
export function projectedPoints(
  points: number,
  elapsedDays: number,
  totalDays: number
): number {
  const elapsed = Math.max(1, Math.min(elapsedDays, totalDays))
  return Math.round((points / elapsed) * totalDays)
}
