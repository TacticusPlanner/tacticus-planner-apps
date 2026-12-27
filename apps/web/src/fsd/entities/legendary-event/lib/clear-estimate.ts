import { npcPowerAtLadder, rosterCharacterPower } from "@/shared/unit-power"
import type { UnitPowerContext } from "@/shared/unit-power"

import type { LegendaryEventRosterUnit } from "../model/types"
import {
  effectiveHordeMultiplier,
  hordeRelics,
  hordeTierName,
} from "./horde-tier-list"
import type { HordeModeTierList } from "./horde-tier-list"
import { npcAdjustedBattlePower, npcTierMultipliers } from "./npc-tier-list"
import type { NpcTierListRecord, NpcTieredBattle } from "./npc-tier-list"
import { ownedCoverageFactor } from "./objective-factors"
import type { CoverageFactor } from "./objective-factors"
import { required } from "@/shared/lib"

/**
 * The clear curve, refitted (Dec 2026) to about 6,400 Lysander battle attempts of players who also
 * logged a miss, on top of the Fabius Bile fit (Nov 2026, about 2,300 attempts, which set the
 * exponent, the catalog `npc-tiers` coefficients and `TEAM_BALANCE`). Lysander teams at 1.36 to 1.8
 * times the requirement, a coin flip on the old curve, cleared four battles in five; Fabius Bile's
 * did about as well. The likely ratio stays above the fit's 50% point (about 0.8, near 1.05 from
 * battle 10 on), since players log their clears more often than their misses. A team clears a battle of NPC-adjusted power P when its balance-adjusted
 * effective power reaches r × (P / reference)^exponent × P. The exponent is slightly negative:
 * early battles need relatively more than their power says, late ones relatively less (the old
 * +0.25 curve read low battles 1–2 too deep and strong balanced teams 1–3 too shallow).
 * The sure ratio is where nine in ten battles cleared, and the stretch ratio keeps its band's width
 * (÷1.73).
 * Web constants, not catalog data: refit them with the NPC tiers from new results and ship a release.
 */
export const CLEAR_ESTIMATE_CURVE = {
  /** The battle power at which the requirement is exactly r × P. */
  referencePower: 100_000,
  /** How fast the requirement outgrows battle power (0 is the linear rule). */
  exponent: -0.1,
  /** A battle within it clears nine times in ten. */
  sureRatio: 2.47,
  /** The estimate's headline depth. */
  likelyRatio: 1.1,
  /** About one battle step below the fit: a battle past it is out of reach. */
  stretchRatio: 0.64,
} as const

/**
 * The team-balance correction, fitted with the curve: a team whose strongest member holds a share s
 * of the members' summed power (horde-mode multipliers excluded) counts its effective power ×
 * exp(−slope × (s − neutralShare)). Lopsided teams read shallower (one carry can't cover the rest),
 * balanced ones deeper: share 0.2 (five equal members) ×1.30, 0.6 ×0.77, 0.9 ×0.52.
 * A team reads at least as well as any copy of it with its strongest members capped at a lower
 * power (`balancedTeamPower`), so an upgrade never lowers its estimate.
 */
const TEAM_BALANCE = {
  /** The top-member share at which the correction is ×1. */
  neutralShare: 0.4,
  slope: 1.3,
} as const

/** Names the curve above in analytics, so results logged under different curves are not mixed.
 *  Bump it whenever a ratio, the exponent, the balance correction, an objective factor or the NPC
 *  tiers change. */
export const CLEAR_ESTIMATE_CURVE_VERSION = "2026-12-23-lysander-refit"

/** True once the curve is fitted to observed clears. */
export const CLEAR_ESTIMATE_CALIBRATED = true

/** The clear curve, the catalog `horde-mode-tiers` list and the unit power formula's inputs in the
 *  shape the calculation reads. */
export interface ClearEstimateConfig {
  /** The headline ratio r: a battle of power P clears when power ≥ r × P (× (P / reference)^exponent
   *  with a `curve`). */
  powerRatio: number
  /** The clear curve and its sure / stretch ratios; absent in hand-built configs, which then use the
   *  plain linear rule and one depth for all three bands. */
  curve?: {
    referencePower: number
    exponent: number
    sureRatio: number
    stretchRatio: number
  }
  /** False while the curve is uncalibrated. */
  calibrated: boolean
  /** The team-balance correction (`TEAM_BALANCE`); absent in hand-built configs, which then read
   *  effective power as is. */
  teamBalance?: { neutralShare: number; slope: number }
  /** Each tiered character's horde-mode multiplier; an untiered character has 1.0. */
  hordeMultipliers: ReadonlyMap<string, number>
  /** Each character's relic multipliers by relic id, used in place of its base multiplier while
   *  the roster has that relic equipped; absent in hand-built configs (no relic ratings). */
  hordeRelicMultipliers?: ReadonlyMap<string, ReadonlyMap<string, number>>
  /** Each tiered character's tier name (S, A…), for display; absent in hand-built configs. */
  hordeTiers?: ReadonlyMap<string, string>
  /** The power formula's game data; null when the `unit-power` dataset is absent (no estimate). */
  unitPower: UnitPowerContext | null
  /** Each tiered enemy NPC's multiplier on its power (catalog `npc-tiers`); an NPC absent here, or
   *  every NPC when this is absent (hand-built configs), uses 1.0. */
  npcMultipliers?: ReadonlyMap<string, number>
  /** One lane's objective factors (`laneEstimateConfig`); absent on the event-wide config and on a
   *  lane without one. */
  coverageFactors?: readonly CoverageFactor[]
}

/** The config fields a power figure reads. */
type PowerConfig = Pick<
  ClearEstimateConfig,
  "hordeMultipliers" | "hordeRelicMultipliers" | "unitPower"
>

/** How far a team (or a single unit) is estimated to clear on a lane (design D3). */
export interface ClearEstimate {
  /** Consecutive battles from battle 1 the power reaches at the headline ratio; 0 when battle 1
   *  fails. */
  depth: number
  /** The depth at the most demanding ratio: battles 1..sureDepth clear for sure (≤ depth). */
  sureDepth: number
  /** The depth at the most lenient ratio: battles past it are out of reach (≥ depth). */
  stretchDepth: number
  battleCount: number
  /** The power the estimate read: effective power for a team (horde-mode multipliers included),
   *  before the team-balance correction. */
  power: number
  /** What the power was multiplied by before comparing with the curve: the team-balance factor times
   *  the lane's objective factor for the team (1 without either). */
  balanceFactor: number
  /** How far above battle `depth`'s threshold, in whole percent; null when `depth` is 0. */
  marginAbovePct: number | null
  /** How far short of battle `depth + 1`'s threshold, in whole percent; null at the last battle. */
  shortfallToNextPct: number | null
  calibrated: boolean
}

/** The roster by unit id, as the estimate reads it. */
export type ClearEstimateRoster = ReadonlyMap<string, LegendaryEventRosterUnit>

/**
 * The config from the clear-curve constants, the catalog `horde-mode-tiers` list (null when that
 * dataset is absent: every character is then untiered), the power context (null when the
 * `unit-power` dataset is absent: nothing is estimated) and the catalog `npc-tiers` list (null when
 * absent: every enemy NPC is untiered). A character's or NPC's own `multiplier` overrides its tier's.
 */
export function clearEstimateConfig(
  hordeModeTiers: HordeModeTierList | null,
  unitPower: UnitPowerContext | null,
  npcTiers: NpcTierListRecord | null = null
): ClearEstimateConfig {
  return {
    unitPower,
    npcMultipliers: npcTierMultipliers(npcTiers),
    powerRatio: CLEAR_ESTIMATE_CURVE.likelyRatio,
    curve: {
      referencePower: CLEAR_ESTIMATE_CURVE.referencePower,
      exponent: CLEAR_ESTIMATE_CURVE.exponent,
      sureRatio: CLEAR_ESTIMATE_CURVE.sureRatio,
      stretchRatio: CLEAR_ESTIMATE_CURVE.stretchRatio,
    },
    teamBalance: TEAM_BALANCE,
    calibrated: CLEAR_ESTIMATE_CALIBRATED,
    hordeMultipliers: new Map(
      (hordeModeTiers?.characters ?? []).flatMap(({ unitId }) => {
        const effective = effectiveHordeMultiplier(hordeModeTiers, unitId)
        return effective === null ? [] : [[unitId, effective] as const]
      })
    ),
    hordeTiers: new Map(
      (hordeModeTiers?.characters ?? []).flatMap(({ unitId }) => {
        const tier = hordeTierName(hordeModeTiers, unitId)
        return tier === null ? [] : [[unitId, tier] as const]
      })
    ),
    hordeRelicMultipliers: new Map(
      (hordeModeTiers?.characters ?? []).flatMap(({ unitId }) => {
        const relics = hordeRelics(hordeModeTiers, unitId)
        return relics.length === 0
          ? []
          : [
              [
                unitId,
                new Map(
                  relics.map((relic) => [relic.equipmentId, relic.multiplier])
                ),
              ] as const,
            ]
      })
    ),
  }
}

/** A unit's horde-mode multiplier: the highest relic multiplier among the relics `rosterUnit` has
 *  equipped (any level), else its base multiplier, 1.0 when it is untiered. */
export function unitHordeMultiplier(
  config: Pick<
    ClearEstimateConfig,
    "hordeMultipliers" | "hordeRelicMultipliers"
  >,
  unitId: string,
  rosterUnit?: { equippedItems?: readonly { equipmentId: string }[] }
): number {
  const base = config.hordeMultipliers.get(unitId) ?? 1
  const relics = config.hordeRelicMultipliers?.get(unitId)
  if (!relics || !rosterUnit?.equippedItems) return base
  const equipped = rosterUnit.equippedItems.flatMap(({ equipmentId }) => {
    const multiplier = relics.get(equipmentId)
    return multiplier === undefined ? [] : [multiplier]
  })
  return equipped.length === 0 ? base : Math.max(...equipped)
}

/** Each roster unit's power per power context. Roster units are immutable records (a projected
 *  upgrade is a new record), so a figure is computed once per record: the plan wizard's upgrade
 *  search asks for the same units' power thousands of times. */
const powerCache = new WeakMap<
  UnitPowerContext,
  WeakMap<LegendaryEventRosterUnit, number | null>
>()

/** A synced unit's in-game power, items included: 0 when the roster does not hold it, null when
 *  its power data is unavailable (no `unit-power` dataset, or a unit or item it does not know). */
export function unitPower(
  unitId: string,
  roster: ClearEstimateRoster,
  context: UnitPowerContext | null
): number | null {
  if (!context) return null
  const record = roster.get(unitId)
  if (!record) return 0
  let byRecord = powerCache.get(context)
  if (!byRecord) {
    byRecord = new WeakMap()
    powerCache.set(context, byRecord)
  }
  const cached = byRecord.get(record)
  if (cached !== undefined) return cached
  const power = rosterCharacterPower(record, context)
  byRecord.set(record, power)
  return power
}

/** The sum of the members' power without horde-mode multipliers (a locked member adds 0); null
 *  when any member's power is unavailable, never a partial sum. */
export function teamPower(
  memberUnitIds: readonly string[],
  roster: ClearEstimateRoster,
  context: UnitPowerContext | null
): number | null {
  return sumUnlessUnavailable(memberUnitIds, (unitId) =>
    unitPower(unitId, roster, context)
  )
}

/** Each member's power without horde-mode multipliers, in member order (a locked member is 0);
 *  null when any member's power is unavailable. */
export function memberPowers(
  memberUnitIds: readonly string[],
  roster: ClearEstimateRoster,
  context: UnitPowerContext | null
): number[] | null {
  const powers: number[] = []
  for (const unitId of memberUnitIds) {
    const power = unitPower(unitId, roster, context)
    if (power === null) return null
    powers.push(power)
  }
  return powers
}

/** The ratio r at which `effectivePower` exactly meets a battle of catalog power `battlePower` on
 *  the shipped curve: above `sureRatio` the battle reads as a safe clear, below `stretchRatio` out of
 *  reach. Analytics compare it with what the team really cleared to refit the ratios. */
export function battlePowerRatio(
  effectivePower: number,
  battlePower: number
): number {
  return (
    effectivePower / requiredClearPower(battlePower, 1, CLEAR_ESTIMATE_CURVE)
  )
}

/** The chance the curve's ratios stand for: the headline ratio is the fit's 50% point, the sure
 *  ratio about one battle step above it reads as nearly sure, the stretch ratio one step below as
 *  out of reach. */
const CHANCE_AT_SURE = 0.9
const CHANCE_AT_STRETCH = 0.1

/**
 * A rough chance (0–1) that a team with this estimate clears a battle of NPC-adjusted power
 * `battlePower` (spec: bonus attempts): 50% at the headline ratio, 90% at the sure ratio, 10% at the
 * stretch ratio, a logistic in the log of the ratio the balance-adjusted power reaches, steeper on
 * the side whose band is narrower. A guide for ranking battles past the estimate, not a fitted
 * probability. Null without a curve.
 */
export function clearChance(
  estimate: Pick<ClearEstimate, "power" | "balanceFactor">,
  battlePower: number,
  config: Pick<ClearEstimateConfig, "powerRatio" | "curve">
): number | null {
  const { curve } = config
  if (!curve) return null
  if (battlePower <= 0) return 1
  const required = requiredClearPower(battlePower, 1, curve)
  const adjusted = estimate.power * estimate.balanceFactor
  if (adjusted <= 0) return 0
  const x = Math.log(adjusted / required / config.powerRatio)
  const odds = (chance: number) => Math.log(chance / (1 - chance))
  const slope =
    x >= 0
      ? odds(CHANCE_AT_SURE) / Math.log(curve.sureRatio / config.powerRatio)
      : -odds(CHANCE_AT_STRETCH) /
        Math.log(config.powerRatio / curve.stretchRatio)
  return 1 / (1 + Math.exp(-slope * x))
}

/** Power × the unit's horde-mode multiplier; 0 when the roster does not hold it, null when its
 *  power is unavailable. */
export function unitEffectivePower(
  unitId: string,
  roster: ClearEstimateRoster,
  config: PowerConfig
): number | null {
  const power = unitPower(unitId, roster, config.unitPower)
  if (power === null) return null
  return power === 0
    ? 0
    : power * unitHordeMultiplier(config, unitId, roster.get(unitId))
}

/** The sum of the non-reserve members' effective power (a locked member adds 0); null when any
 *  member's power is unavailable. */
export function teamEffectivePower(
  memberUnitIds: readonly string[],
  roster: ClearEstimateRoster,
  config: PowerConfig
): number | null {
  return sumUnlessUnavailable(memberUnitIds, (unitId) =>
    unitEffectivePower(unitId, roster, config)
  )
}

function sumUnlessUnavailable(
  unitIds: readonly string[],
  powerOf: (unitId: string) => number | null
): number | null {
  let sum = 0
  for (const unitId of unitIds) {
    const power = powerOf(unitId)
    if (power === null) return null
    sum += power
  }
  return sum
}

/** The power a battle of catalog power `battlePower` needs at ratio `ratio`: r × P, times
 *  (P / reference)^exponent on the curve. */
export function requiredClearPower(
  battlePower: number,
  ratio: number,
  curve: ClearEstimateConfig["curve"]
): number {
  // A battle of no power needs none (a negative exponent would otherwise read 0^-x as infinite).
  if (battlePower <= 0) return 0
  return curve
    ? ratio *
        (battlePower / curve.referencePower) ** curve.exponent *
        battlePower
    : ratio * battlePower
}

/** Consecutive battles from battle 1 whose requirement at `ratio` the power reaches. */
function depthAt(
  power: number,
  battlePowers: readonly number[],
  ratio: number,
  curve: ClearEstimateConfig["curve"]
): number {
  const missed = battlePowers.findIndex(
    (battlePower) => power < requiredClearPower(battlePower, ratio, curve)
  )
  return missed === -1 ? battlePowers.length : missed
}

/**
 * The largest n such that the power reaches the requirement of every battle 1..n (battles are
 * played in order) at the headline ratio, with the margin above battle n and the shortfall to
 * battle n + 1 as whole percents, and the sure and stretch depths at the curve's other ratios.
 */
export function estimateClearDepth(
  power: number,
  battlePowers: readonly number[],
  config: Pick<ClearEstimateConfig, "powerRatio" | "curve" | "calibrated">,
  balanceFactor = 1
): ClearEstimate {
  const { curve } = config
  const adjusted = power * balanceFactor
  const threshold = (index: number) =>
    requiredClearPower(
      required(battlePowers[index], `battle ${index + 1}'s power`),
      config.powerRatio,
      curve
    )
  const depth = depthAt(adjusted, battlePowers, config.powerRatio, curve)
  return {
    depth,
    sureDepth: curve
      ? Math.min(depth, depthAt(adjusted, battlePowers, curve.sureRatio, curve))
      : depth,
    stretchDepth: curve
      ? Math.max(
          depth,
          depthAt(adjusted, battlePowers, curve.stretchRatio, curve)
        )
      : depth,
    battleCount: battlePowers.length,
    power,
    balanceFactor,
    marginAbovePct:
      depth > 0 && threshold(depth - 1) > 0
        ? Math.round((adjusted / threshold(depth - 1) - 1) * 100)
        : null,
    shortfallToNextPct:
      depth < battlePowers.length
        ? Math.round((1 - adjusted / threshold(depth)) * 100)
        : null,
    calibrated: config.calibrated,
  }
}

/** The strongest member's share of the members' summed power; null when they sum to 0. */
export function topMemberShare(powers: readonly number[]): number | null {
  const total = powers.reduce((sum, power) => sum + power, 0)
  return total > 0 ? Math.max(...powers) / total : null
}

/** The team-balance factor for a top-member share (`TEAM_BALANCE`): 1 without the correction or a
 *  share. */
export function teamBalanceFactor(
  share: number | null,
  balance: ClearEstimateConfig["teamBalance"]
): number {
  return balance && share !== null
    ? Math.exp(-balance.slope * (share - balance.neutralShare))
    : 1
}

/**
 * The team's effective power × its team-balance factor, at least that of the team with its
 * strongest members capped at any lower power c: max over c of E(c) × factor(share(c)). A stronger
 * member can always fight like a weaker one, so raising any member's power never lowers the result
 * (the uncapped factor alone can: the share it adds can cost more than the power). `power` is each
 * member's power without horde-mode multipliers, `multiplier` its horde-mode multiplier.
 */
export function balancedTeamPower(
  members: readonly { power: number; multiplier: number }[],
  balance: ClearEstimateConfig["teamBalance"]
): number {
  if (!balance) {
    return members.reduce(
      (sum, member) => sum + member.power * member.multiplier,
      0
    )
  }
  const sorted = members
    .filter((member) => member.power > 0)
    .toSorted((a, b) => b.power - a.power)
  let best = 0
  // With the top `capped` members at c and the rest unchanged: E(c) = rest + weight × c, share
  // c / (restRaw + capped × c). Its maximum on each segment is at an end or where the derivative
  // of ln E − slope × share is 0: weight × (restRaw + capped·c)² = slope × restRaw × E(c).
  for (let capped = 1; capped <= sorted.length; capped++) {
    const top = sorted.slice(0, capped)
    const rest = sorted.slice(capped)
    const weight = top.reduce((sum, member) => sum + member.multiplier, 0)
    const restEffective = rest.reduce(
      (sum, member) => sum + member.power * member.multiplier,
      0
    )
    const restRaw = rest.reduce((sum, member) => sum + member.power, 0)
    const high = required(top.at(-1), "the lowest capped member").power
    const low = rest[0]?.power ?? 0
    const valueAt = (cap: number) =>
      (restEffective + weight * cap) *
      teamBalanceFactor(cap / (restRaw + capped * cap), balance)
    const a = weight * capped ** 2
    const b = 2 * weight * restRaw * capped - balance.slope * restRaw * weight
    const c = weight * restRaw ** 2 - balance.slope * restRaw * restEffective
    const discriminant = b ** 2 - 4 * a * c
    const roots =
      discriminant >= 0
        ? [
            (-b + Math.sqrt(discriminant)) / (2 * a),
            (-b - Math.sqrt(discriminant)) / (2 * a),
          ]
        : []
    for (const cap of [high, low, ...roots]) {
      if (cap > 0 && cap >= low && cap <= high) {
        best = Math.max(best, valueAt(cap))
      }
    }
  }
  return best
}

/** The members the roster does not hold (they add nothing to the estimate). */
export function lockedMemberCount(
  memberUnitIds: readonly string[],
  roster: ClearEstimateRoster
): number {
  return memberUnitIds.filter((unitId) => !roster.has(unitId)).length
}

/** A team's estimate on a lane; null when no member is owned (nothing to estimate from) or any
 *  member's power is unavailable. */
export function teamClearEstimate(
  memberUnitIds: readonly string[],
  battlePowers: readonly number[],
  roster: ClearEstimateRoster,
  config: ClearEstimateConfig
): ClearEstimate | null {
  if (lockedMemberCount(memberUnitIds, roster) === memberUnitIds.length) {
    return null
  }
  const power = teamEffectivePower(memberUnitIds, roster, config)
  if (power === null) return null
  const coverage = ownedCoverageFactor(
    memberUnitIds,
    roster,
    config.coverageFactors
  )
  const powers = config.teamBalance
    ? memberPowers(memberUnitIds, roster, config.unitPower)
    : null
  if (!powers || power <= 0) {
    return estimateClearDepth(power, battlePowers, config, coverage)
  }
  const members = memberUnitIds.map((unitId, index) => ({
    power: required(powers[index], `${unitId}'s power`),
    multiplier: unitHordeMultiplier(config, unitId, roster.get(unitId)),
  }))
  const balance = balancedTeamPower(members, config.teamBalance) / power
  return estimateClearDepth(power, battlePowers, config, balance * coverage)
}

/** A team of five like this unit (balanced, so with the team-balance factor of a 0.2 share); null when the roster does not hold it or its power is
 *  unavailable. */
export function unitClearEstimate(
  unitId: string,
  battlePowers: readonly number[],
  roster: ClearEstimateRoster,
  config: ClearEstimateConfig
): ClearEstimate | null {
  if (!roster.has(unitId)) return null
  const power = unitEffectivePower(unitId, roster, config)
  if (power === null) return null
  // Five equal members: the strongest holds a fifth of the power.
  const factor = teamBalanceFactor(1 / 5, config.teamBalance)
  return estimateClearDepth(5 * power, battlePowers, config, factor)
}

/** The depth to show and plan with (design D2): the run's manual depth, else the estimate. */
export function teamEffectiveDepth(
  manualDepth: number | null,
  estimate: Pick<ClearEstimate, "depth"> | null
): number | null {
  return manualDepth ?? estimate?.depth ?? null
}

/**
 * A lane's battle powers in battle order, each scaled by its enemies' NPC tier multipliers
 * (`npcAdjustedBattlePower`, weighted by each enemy's estimated power at its ladder row): the
 * thresholds a team's effective power is compared with. Equal to `laneBattlePowers` while every
 * enemy is untiered or at 1.0. Null while any of the lane's battles is missing.
 */
export function laneThresholdPowers(
  battleIds: readonly string[],
  battles: readonly (NpcTieredBattle & { id: string })[],
  config: Pick<ClearEstimateConfig, "npcMultipliers" | "unitPower">
): number[] | null {
  return laneBattlePowers(
    battleIds,
    battles.map((battle) => ({
      id: battle.id,
      power: thresholdPower(battle, config),
    }))
  )
}

function thresholdPower(
  battle: NpcTieredBattle,
  config: Pick<ClearEstimateConfig, "npcMultipliers" | "unitPower">
): number {
  const context = config.unitPower
  return npcAdjustedBattlePower(
    battle,
    config.npcMultipliers ?? new Map(),
    (npcId, ladderIndex) =>
      context ? npcPowerAtLadder(npcId, ladderIndex, context) : null
  )
}

/** The rough chance (`clearChance`) that a team wins one battle outside a lane, a campaign's say.
 *  `members` as `balancedTeamPower` reads them. Null without a curve. */
export function battleWinChance(
  members: readonly { power: number; multiplier: number }[],
  battle: NpcTieredBattle,
  config: ClearEstimateConfig
): number | null {
  return clearChance(
    {
      power: balancedTeamPower(members, config.teamBalance),
      balanceFactor: 1,
    },
    thresholdPower(battle, config),
    config
  )
}

/** A lane's battle powers in battle order; null while any of its battles is missing. */
export function laneBattlePowers(
  battleIds: readonly string[],
  battles: readonly { id: string; power: number }[]
): number[] | null {
  const powerById = new Map(battles.map((battle) => [battle.id, battle.power]))
  const powers = battleIds.map((id) => powerById.get(id))
  return powers.every((power) => power !== undefined) ? powers : null
}
