import {
  HRE_BONUS_PER_PAYOUT,
  HRE_DAILY_PAYOUTS,
  HRE_EVENT_WEEKS,
  HRE_LARGEST_BUNDLE,
  HRE_OH_SO_CLOSE_SHARDS,
  HRE_PASS_DAILY,
  HRE_PASS_DAYS,
  HRE_PASS_INSTANT,
} from "./hre-reward-tables"
import type { HreCampaignScoring } from "./hre-battle-points"
import type { HreGuildRaidScoring } from "./hre-guild-raid-points"
import type { HreBracket, HreStep } from "./hre-rules"

/** How much the player spends on the event: nothing, the week 1 pass and Bonus Delivery, or every
 *  pass, delivery, Premium Battle Pass and the largest bundle each week. */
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
  /** The chain starts with unlocking the featured hero, so it pays only once the event's shards do. */
  needsHero?: boolean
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
  /** The Oh So Close offer's blackstone price for the missing shards of the unlock and of a later
   *  step; null when it isn't served. */
  ohSoClose?: { unlock: OhSoClosePrice; ascension: OhSoClosePrice } | null
  /** The number the event's paid offers carry, or null when unknown. */
  offersNumber?: number | null
  /** How campaign battles score points; null when it isn't served. */
  campaignScoring?: HreCampaignScoring | null
  /** How Guild Raid battles score points; null when it isn't served. */
  guildRaidScoring?: HreGuildRaidScoring | null
}

type OhSoClosePrice = { base: number; multiplier: number }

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
export function weeksBought(preset: HrePreset): number {
  return preset === "free" ? 0 : preset === "light" ? 1 : HRE_EVENT_WEEKS
}

/** What decides a payoff besides the event's rules. */
type HrePayoffInput = {
  points: number
  rank: HreRankPick
  preset: HrePreset
  /** Missions done by chain id, when only those count (the event's last days); null counts every
   *  mission of the chains the preset plays. */
  done?: Readonly<Record<string, number>> | null
}

/** Crates opened in shop order while the currency covers the next one. */
function openCrates(chests: HrePayoffRules["chests"], currency: number) {
  let crates = 0
  let spent = 0
  let shards = 0
  for (const chest of chests) {
    if (spent + chest.cost > currency) break
    crates += 1
    spent += chest.cost
    shards += chest.shards
  }
  return { crates, spent, shards }
}

/** The payoff when exactly these free chains pay. */
function payoffWith(
  rules: HrePayoffRules,
  input: HrePayoffInput,
  startRarity: string | null,
  freeChains: readonly HreChain[]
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
  const done = input.done ?? null
  const counted = (chain: HreChain): HreChain =>
    done
      ? { ...chain, missions: chain.missions.slice(0, done[chain.id] ?? 0) }
      : chain
  const paidFreeChains = freeChains.map(counted)
  const passChains = rules.chains
    .filter((chain) => chain.premium && (chain.week ?? 1) <= weeks)
    .map(counted)
  const days = HRE_DAILY_PAYOUTS
  const chains = sum(paidFreeChains.map(chainCurrency))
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
    sum(
      [...paidFreeChains, ...passChains].map((chain) => chain.missions.length)
    ) +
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
  const opened = openCrates(rules.chests, currency)
  const chestShards = bracket.week1.shards + bracket.week2.shards
  const shards = opened.shards + chestShards
  const steps = payoffSteps(rules, startRarity)
  const reached = steps.filter((step) => step.shards <= shards).at(-1) ?? null
  const nextStep = steps.find((step) => step.shards > shards)
  return {
    points,
    bracket,
    sources,
    currency,
    crates: opened.crates,
    spent: opened.spent,
    crateShards: opened.shards,
    chestShards,
    shards,
    reached,
    next: nextStep
      ? { step: nextStep, shards: nextStep.shards - shards }
      : null,
  }
}

/**
 * Where the event ends for the featured hero: every currency source for `points` at the end of the
 * event, the rank pick and the preset, the crates that currency opens in shop order, and the step
 * their shards plus the leaderboard chests' shards reach. The free chains count in full (they fill
 * from normal play) unless `done` limits them to the missions finished. A chain that starts with
 * unlocking the hero counts only when the event reaches that unlock without it.
 */
export function hrePayoff(
  rules: HrePayoffRules,
  input: HrePayoffInput,
  startRarity: string | null
): HrePayoff {
  const freeChains = rules.chains.filter((chain) => !chain.premium)
  const withoutHero = freeChains.filter((chain) => !chain.needsHero)
  // Finished missions of the hero's chain were earned, whatever the projection says.
  if (input.done || withoutHero.length === freeChains.length)
    return payoffWith(rules, input, startRarity, freeChains)
  const before = payoffWith(rules, input, startRarity, withoutHero)
  return before.reached === null
    ? before
    : payoffWith(rules, input, startRarity, freeChains)
}

/** What one chain is worth to the featured hero. */
type HreChainEffect = {
  chain: HreChain
  /** The currency of all its missions. */
  currency: number
  /** `counted`: in the payoff. `needsHero`: starts with an unlock the payoff doesn't reach. `locked`:
   *  comes with an event pass the preset doesn't buy. */
  state: "counted" | "needsHero" | "locked"
  /** The shards it adds: what the payoff would lose without a counted chain, or gain with a locked
   *  one. Crates open one by one, so a chain can add none on its own. */
  shards: number
}

export type HreChainEffects = {
  chains: readonly HreChainEffect[]
  /** The payoff when no chain mission is finished. */
  without: HrePayoff
}

/** What the mission chains add to the payoff at these points, rank and preset: each on its own, and
 *  where the event ends without any of them. */
export function hreChainEffects(
  rules: HrePayoffRules,
  input: Omit<HrePayoffInput, "done">,
  startRarity: string | null
): HreChainEffects {
  const payoffOf = (chains: readonly HreChain[]) =>
    hrePayoff({ ...rules, chains }, input, startRarity)
  const payoff = payoffOf(rules.chains)
  const weeks = weeksBought(input.preset)
  return {
    chains: rules.chains.map((chain) => {
      const others = rules.chains.filter((other) => other !== chain)
      const currency = chainCurrency(chain)
      if (chain.needsHero && payoff.reached === null)
        return { chain, currency, state: "needsHero", shards: 0 }
      if (chain.premium && (chain.week ?? 1) > weeks) {
        // As a free chain it pays without the rest of its pass.
        const bought = payoffOf([...others, { ...chain, premium: false }])
        return {
          chain,
          currency,
          state: "locked",
          shards: bought.shards - payoff.shards,
        }
      }
      return {
        chain,
        currency,
        state: "counted",
        shards: payoff.shards - payoffOf(others).shards,
      }
    }),
    without: payoffOf([]),
  }
}

/** The blackstone the game's Oh So Close offer asks for the shards still missing to the next step,
 *  or null when the gap is too wide for it, there is none, or its price isn't known. */
export function ohSoCloseCost(
  rules: Pick<HrePayoffRules, "ohSoClose">,
  payoff: Pick<HrePayoff, "reached" | "next">
): number | null {
  if (!rules.ohSoClose || !payoff.next) return null
  const { shards } = payoff.next
  if (shards > HRE_OH_SO_CLOSE_SHARDS) return null
  const price = payoff.reached
    ? rules.ohSoClose.ascension
    : rules.ohSoClose.unlock
  return price.base + price.multiplier * shards
}

/**
 * For each step the hero can reach, the fewest end-of-event points whose payoff reaches it at this
 * rank and preset (points only change the milestones, so the milestone thresholds are the
 * candidates), or null when even every milestone falls short.
 */
export function hrePointsNeeded(
  rules: HrePayoffRules,
  input: Omit<HrePayoffInput, "points">,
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

/** The end-of-event points at the pace of the points entered: over the days elapsed by then (at least
 *  one), stretched to the whole event. */
export function projectedPoints(
  points: number,
  elapsedDays: number,
  totalDays: number
): number {
  const elapsed = Math.max(1, Math.min(elapsedDays, totalDays))
  return Math.round((points / elapsed) * totalDays)
}
