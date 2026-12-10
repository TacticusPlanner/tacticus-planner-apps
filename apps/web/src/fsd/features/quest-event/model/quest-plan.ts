import type { EquipmentStorageModel } from "@workspace/game-catalog"
import type { Rank, Rarity } from "@workspace/game-domain"

import type { CharacterPowerValues } from "@/shared/unit-power"

import type { QuestBattle } from "./quest-battles"
import { estimateQuestBattle, keepsRolePick } from "./quest-estimates"
import type { QuestBattleEstimate } from "./quest-estimates"
import type { QuestScoring } from "./quest-score"
import { capUnitState, featuredHeroState, selectQuestTeam } from "./quest-team"
import type {
  QuestRosterUnit,
  QuestTeam,
  QuestTeamCandidate,
  QuestTeamCharacter,
} from "./quest-team"
import { questItemCapper, questTierCap } from "./quest-tier-cap"
import type { QuestTierCap } from "./quest-tier-cap"

export type QuestBattlePlan = {
  team: QuestTeam
  /** The enemies' summed power at their ladder rows; null when it cannot be computed. */
  enemyPower: number | null
  /** Null when no estimate can be made: unit power absent or failed, or no synced roster. */
  estimate: QuestBattleEstimate | null
}

/** One roster unit at another rank with no upgrades applied (the prep list's what-if). */
type QuestRankOverride = { unitId: string; rank: Rank }

/** Plans one battle; `override` re-plans it with one unit ranked up. */
export type QuestPlanner = (
  battle: QuestBattle,
  override?: QuestRankOverride
) => QuestBattlePlan

type PowerOf = (unitId: string, values: CharacterPowerValues) => number | null

type TierState = {
  cap: QuestTierCap
  candidates: QuestTeamCandidate[]
  featuredPower: number | null
}

const sameTeam = (a: QuestTeam, b: QuestTeam) =>
  a.members.length === b.members.length &&
  a.members.every((member, index) => member.unitId === b.members[index]?.unitId)

/**
 * The battle planner behind `useQuestPlan` (spec: quest-event-teams, quest-event-clear-estimates):
 * every battle's suggested team and clear estimates from the synced roster, each unit's power taken
 * at the battle tier's rarity cap. Tier candidates and enemy power are computed once and shared by
 * the battles of a tier. `powerOf` null (unit power unavailable) leaves power and estimates out.
 */
export function createQuestPlanner(input: {
  units: readonly QuestRosterUnit[]
  characterOf: (id: string) => QuestTeamCharacter | undefined
  featured: QuestTeamCharacter
  powerOf: PowerOf | null
  battlePower: (battle: QuestBattle) => number | null
  allowedFactionIds: readonly string[]
  summoners: ReadonlySet<string>
  equipment: readonly EquipmentStorageModel[] | undefined
  scoring: QuestScoring | null
}): QuestPlanner {
  const { units, characterOf, featured, powerOf, scoring } = input
  const unsynced = units.length === 0
  const capItem = questItemCapper(input.equipment)
  const tiers = new Map<Rarity, TierState>()
  const enemyPowers = new Map<number, number | null>()

  const candidateOf = (
    unit: QuestRosterUnit,
    cap: QuestTierCap
  ): QuestTeamCandidate | null => {
    const character = characterOf(unit.unitId)
    if (!character) return null
    const { values, atCap, aboveCap } = capUnitState(unit, cap, capItem)
    return {
      character,
      power: powerOf ? powerOf(unit.unitId, values) : null,
      atCap,
      aboveCap,
      progression: values.progression,
      rank: values.rank,
    }
  }
  const tierOf = (rarity: Rarity): TierState => {
    const held = tiers.get(rarity)
    if (held) return held
    const cap = questTierCap(rarity, input.equipment)
    const state = {
      cap,
      candidates: units.flatMap((unit) => candidateOf(unit, cap) ?? []),
      featuredPower: powerOf
        ? powerOf(featured.id, featuredHeroState(cap))
        : null,
    }
    tiers.set(rarity, state)
    return state
  }
  const enemyPowerOf = (battle: QuestBattle) => {
    if (!enemyPowers.has(battle.number)) {
      enemyPowers.set(battle.number, powerOf ? input.battlePower(battle) : null)
    }
    return enemyPowers.get(battle.number) ?? null
  }

  return (battle, override) => {
    const tier = tierOf(battle.tier)
    const { cap } = tier
    const roster = override
      ? units.map((unit) =>
          unit.unitId === override.unitId
            ? { ...unit, rank: override.rank, appliedUpgradeSlots: [] }
            : unit
        )
      : units
    const candidates = override
      ? tier.candidates.map((candidate) => {
          if (candidate.character.id !== override.unitId) return candidate
          const unit = roster.find((entry) => entry.unitId === override.unitId)
          return (unit && candidateOf(unit, cap)) ?? candidate
        })
      : tier.candidates
    const select = (ignoreObjectives: boolean, preferRoles = true) =>
      selectQuestTeam({
        featured,
        featuredPower: tier.featuredPower,
        featuredLevel: { progression: cap.progression, rank: cap.rank },
        candidates,
        allowedFactionIds: input.allowedFactionIds,
        objectives: battle.objectives,
        deploySlots: battle.deploySlots,
        summoners: input.summoners,
        ignoreObjectives,
        preferRoles,
      })
    const enemyPower = enemyPowerOf(battle)
    const estimateOf = (team: QuestTeam) =>
      powerOf && !unsynced && scoring
        ? estimateQuestBattle({
            battle,
            battlePower: enemyPower,
            team,
            buildHardRulesTeam: () => select(true, false),
            scoring,
            gainAtCap: (unitId) => {
              const unit = roster.find((entry) => entry.unitId === unitId)
              const candidate = candidates.find(
                (entry) => entry.character.id === unitId
              )
              if (!unit || candidate?.power == null) return null
              const { values } = capUnitState(unit, cap, capItem)
              const full = powerOf(unitId, {
                ...values,
                progression: cap.progression,
                rank: cap.rank,
                appliedUpgradeSlots:
                  values.rank === cap.rank ? values.appliedUpgradeSlots : [],
                activeAbilityLevel: cap.abilityLevel,
                passiveAbilityLevel: cap.abilityLevel,
              })
              return full === null ? null : full - candidate.power
            },
          })
        : null
    // A healer, mechanic or summoner only breaks ties (keepsRolePick).
    const withRole = select(false)
    const withRoleEstimate = estimateOf(withRole)
    const strongest = select(false, false)
    if (sameTeam(withRole, strongest)) {
      return { team: withRole, enemyPower, estimate: withRoleEstimate }
    }
    const strongestEstimate = estimateOf(strongest)
    const keep = keepsRolePick(
      { team: withRole, estimate: withRoleEstimate },
      { team: strongest, estimate: strongestEstimate }
    )
    const team = keep ? withRole : strongest
    const estimate = keep ? withRoleEstimate : strongestEstimate
    return { team, enemyPower, estimate }
  }
}
