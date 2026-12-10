import { progressionIndex, rankIndex } from "@workspace/game-domain"
import type { Progression, Rank } from "@workspace/game-domain"

import { unitDealtDamageTypes } from "@/entities/legendary-event"
import type { CharacterPowerValues } from "@/shared/unit-power"

import { objectiveTraitId } from "./quest-objectives"
import type { QuestItemCapper, QuestTierCap } from "./quest-tier-cap"

/** The featured hero's health, armour and damage bonus in a quest (wiki). */
const FEATURED_STAT_FACTOR = 1.2

/** A synced character record, as the cap and the power formula read it (`abilities[0]` active). */
export type QuestRosterUnit = {
  unitId: string
  rank: Rank
  progressionIndex: Progression
  appliedUpgradeSlots?: readonly number[]
  abilities?: readonly { level: number }[]
  equippedItems?: readonly { equipmentId: string; level: number }[]
}

/** The catalog character fields eligibility reads. */
export type QuestTeamCharacter = {
  id: string
  faction: string
  traits: readonly string[]
  meleeDamage: string
  meleeHits: number
  rangedDamage: string | null
  rangedHits: number | null
  activeAbilityDamage?: readonly string[]
  passiveAbilityDamage?: readonly string[]
  /** Catalog `summons`: any value but "none" summons (feedback round 4). */
  summons?: string
}

/** The roles that matter in a quest (feedback round 4): healers and mechanics keep a team up,
 *  summoners draw enemy attacks away with their summons. */
export type QuestUnitRole = "healer" | "mechanic" | "summoner"

/** A unit's quest roles: the Healer and Mechanic traits, and any summoning (catalog `summons`). */
export function questUnitRoles(unit: QuestTeamCharacter): QuestUnitRole[] {
  const roles: QuestUnitRole[] = []
  if (unit.traits.includes("Healer")) roles.push("healer")
  if (unit.traits.includes("Mechanic")) roles.push("mechanic")
  if (unit.summons !== undefined && unit.summons !== "none") {
    roles.push("summoner")
  }
  return roles
}

type Objective = { type: string; target?: string | null; score: number }

/** A unit's rarity and stars, and rank. */
export type QuestUnitLevel = { progression: Progression; rank: Rank }

/**
 * A synced unit's state clamped to a tier's rarity cap (design D1): progression and rank, ability
 * levels and items. Slots applied are kept only when the rank is not lowered. `capItem` swaps each
 * item for what it counts as under the cap (`questItemCapper`; Quest audit E1); without it item
 * levels are only clamped to the cap's item level. `atCap` is true when the unit reaches the cap's
 * progression. `aboveCap` is the unit's own rarity, stars and rank when the cap lowers either of
 * them, else null.
 */
export function capUnitState(
  unit: QuestRosterUnit,
  cap: QuestTierCap,
  capItem: QuestItemCapper = clampItemLevel
): {
  values: CharacterPowerValues
  atCap: boolean
  aboveCap: QuestUnitLevel | null
} {
  const atCap =
    progressionIndex(unit.progressionIndex) >= progressionIndex(cap.progression)
  const rankLowered = rankIndex(unit.rank) > rankIndex(cap.rank)
  const progressionLowered =
    progressionIndex(unit.progressionIndex) > progressionIndex(cap.progression)
  return {
    atCap,
    aboveCap:
      rankLowered || progressionLowered
        ? { progression: unit.progressionIndex, rank: unit.rank }
        : null,
    values: {
      progression: atCap ? cap.progression : unit.progressionIndex,
      rank: rankLowered ? cap.rank : unit.rank,
      appliedUpgradeSlots: rankLowered ? [] : (unit.appliedUpgradeSlots ?? []),
      activeAbilityLevel: Math.min(
        unit.abilities?.[0]?.level ?? 1,
        cap.abilityLevel
      ),
      passiveAbilityLevel: Math.min(
        unit.abilities?.[1]?.level ?? 1,
        cap.abilityLevel
      ),
      items: (unit.equippedItems ?? []).flatMap((item) => {
        const capped = capItem(item, cap)
        return capped ? [capped] : []
      }),
    },
  }
}

const clampItemLevel: QuestItemCapper = (item, cap) => ({
  equipmentId: item.equipmentId,
  level: Math.min(item.level, cap.itemLevel ?? Number.POSITIVE_INFINITY),
})

/** The featured hero's loaner: the cap's progression and rank, abilities at the cap, no items, and
 *  the 1.2 stat factor, whether or not the player owns it. */
export function featuredHeroState(cap: QuestTierCap): CharacterPowerValues {
  return {
    progression: cap.progression,
    rank: cap.rank,
    appliedUpgradeSlots: [],
    activeAbilityLevel: cap.abilityLevel,
    passiveAbilityLevel: cap.abilityLevel,
    items: [],
    statFactor: FEATURED_STAT_FACTOR,
  }
}

const maxHits = (unit: QuestTeamCharacter) =>
  Math.max(unit.meleeHits, unit.rangedHits ?? 0)

function dealsDamageType(unit: QuestTeamCharacter, type: string) {
  return unitDealtDamageTypes({
    ...unit,
    activeAbilityDamage: [...(unit.activeAbilityDamage ?? [])],
    passiveAbilityDamage: [...(unit.passiveAbilityDamage ?? [])],
  }).includes(type)
}

/**
 * Whether a unit passes a restricting objective; null for objectives that filter nobody
 * (`DamageType`, `NoDamageTakenByAnyHero` and unknown types).
 */
export function passesObjective(
  unit: QuestTeamCharacter,
  objective: Objective,
  summoners: ReadonlySet<string>
): boolean | null {
  const target = objective.target ?? ""
  switch (objective.type) {
    case "NotTrait":
      return !unit.traits.includes(objectiveTraitId(target))
    case "NotFaction":
      return unit.faction !== target
    case "NotDamageType":
      return !dealsDamageType(unit, target)
    case "HasRangedAttack":
      return !!unit.rangedDamage
    case "MaxHits":
      return maxHits(unit) <= Number(target)
    case "MinHits":
      return maxHits(unit) >= Number(target)
    case "UseNoSummons":
      return !summoners.has(unit.id)
    case "DoNoHealOrRepair":
      return (
        !unit.traits.includes("Healer") && !unit.traits.includes("Mechanic")
      )
    default:
      return null
  }
}

type QuestTeamMember = {
  unitId: string
  /** Healer, mechanic or summoner, for the role icons. */
  roles: QuestUnitRole[]
  featured: boolean
  /** Null when the unit power data is unavailable. */
  power: number | null
  atCap: boolean
  /** The unit's rarity and stars, and rank, clamped to the tier's cap (what it fights at). */
  progression: Progression
  rank: Rank
  /** The unit's own level when the cap lowers it (the featured hero's loaner never is). */
  aboveCap: QuestUnitLevel | null
}

export type QuestObjectiveBadge =
  | { kind: "met" }
  | { kind: "notMet" }
  | { kind: "unreachable" }
  | { kind: "noEligible" }
  | { kind: "dependsOnPlay" }
  | { kind: "none" }

export type QuestTeam = {
  members: QuestTeamMember[]
  /** Null when power is unavailable. */
  totalPower: number | null
  eligibleCount: number
  /** Every eligible unit besides the featured hero, strongest first: the team's other options. */
  eligible: Omit<QuestTeamMember, "featured">[]
  /** Units of the allowed factions that break an objective the featured hero meets, strongest
   *  first: listed after the eligible ones, so a player can still compare them. */
  offObjective: Omit<QuestTeamMember, "featured">[]
  /** Slots for units other than the featured hero. */
  openSlots: number
  badges: QuestObjectiveBadge[]
  /** Per objective, the members that break it (empty when none does). */
  breakers: string[][]
  powerUnavailable: boolean
  /** The roles the team keeps one of (`preferredQuestRoles`); empty for no preference. */
  preferredRoles: readonly QuestUnitRole[]
}

/** Objectives that make healing pointless or forbidden: a no-healing rule, or no damage taken. */
const NO_SUSTAIN_OBJECTIVES = new Set([
  "DoNoHealOrRepair",
  "NoDamageTakenByAnyHero",
])

/**
 * The roles the suggested team keeps one of (feedback round 4): a healer, mechanic or summoner
 * (summons distract enemies). A no-healing or no-damage-taken objective leaves summoners only. With
 * summons ruled out (`UseNoSummons` in force) summoners don't count: the forced ones are already
 * left out, and the others must not summon.
 */
export function preferredQuestRoles(
  objectives: readonly Objective[],
  summonsRuledOut: boolean
): readonly QuestUnitRole[] {
  const noSustain = objectives.some((objective) =>
    NO_SUSTAIN_OBJECTIVES.has(objective.type)
  )
  const roles: QuestUnitRole[] = noSustain ? [] : ["healer", "mechanic"]
  if (!summonsRuledOut) roles.push("summoner")
  return roles
}

export type QuestTeamCandidate = {
  character: QuestTeamCharacter
  /** Capped power; null when unavailable. */
  power: number | null
  atCap: boolean
  /** Rarity-then-rank order for the fallback when power is unavailable. */
  progression: Progression
  rank: Rank
  /** The unit's own level when the cap lowers it, else null. */
  aboveCap: QuestUnitLevel | null
}

function byStrength(a: QuestTeamCandidate, b: QuestTeamCandidate) {
  if (a.power !== null && b.power !== null && a.power !== b.power) {
    return b.power - a.power
  }
  if (a.power === null || b.power === null) {
    const progression =
      progressionIndex(b.progression) - progressionIndex(a.progression)
    if (progression !== 0) return progression
    const rank = rankIndex(b.rank) - rankIndex(a.rank)
    if (rank !== 0) return rank
  }
  return a.character.id < b.character.id ? -1 : 1
}

/**
 * Puts the strongest eligible unit with a preferred role in place of the weakest pick (`picked` is
 * changed in place), unless the featured hero or a pick already has one. Returns that unit.
 */
function addRolePick(
  featured: QuestTeamCharacter,
  picked: QuestTeamCandidate[],
  eligible: readonly QuestTeamCandidate[],
  preferredRoles: readonly QuestUnitRole[]
): QuestTeamCandidate | undefined {
  const hasRole = (unit: QuestTeamCharacter) =>
    questUnitRoles(unit).some((role) => preferredRoles.includes(role))
  if (
    picked.length === 0 ||
    hasRole(featured) ||
    picked.some(({ character }) => hasRole(character))
  ) {
    return undefined
  }
  // Every eligible unit is picked while slots stay open, so a role pick only ever replaces one.
  const rolePick = eligible.find(
    (candidate) => !picked.includes(candidate) && hasRole(candidate.character)
  )
  if (rolePick) picked[picked.length - 1] = rolePick
  return rolePick
}

/** Puts a damage-type swap in a free slot, else in place of the weakest pick but the role pick.
 *  The objective's points outrank the role: with one open slot, the role pick gives way. */
function placeSwap(
  picked: QuestTeamCandidate[],
  swap: QuestTeamCandidate,
  openSlots: number,
  rolePick: QuestTeamCandidate | undefined
) {
  if (picked.length < openSlots) {
    picked.push(swap)
    return
  }
  const replaced = picked.findLastIndex((candidate) => candidate !== rolePick)
  picked[replaced >= 0 ? replaced : picked.length - 1] = swap
}

/**
 * The suggested team (design D2): the featured hero, then the eligible candidates by capped power
 * (ties by id) up to `deploySlots` − 1. When nobody in it has a preferred role
 * (`preferredQuestRoles`), the strongest eligible unit that does takes the weakest pick's place;
 * then one swap for a `DamageType` objective nobody meets, which keeps that role pick.
 * A restriction the featured hero fails is unreachable and filters nobody (design D4).
 * `ignoreObjectives` builds the hard-rules team (allowed factions only) and still badges it against
 * the objectives, for the estimate without objectives.
 */
export function selectQuestTeam(input: {
  featured: QuestTeamCharacter
  featuredPower: number | null
  /** The featured hero's loaner at the cap (`featuredHeroState`). */
  featuredLevel: QuestUnitLevel
  candidates: readonly QuestTeamCandidate[]
  allowedFactionIds: readonly string[]
  objectives: readonly Objective[]
  deploySlots: number
  summoners: ReadonlySet<string>
  ignoreObjectives?: boolean
  /** False builds the team without the role pick, for `keepsRolePick` (default true). */
  preferRoles?: boolean
}): QuestTeam {
  const { featured, objectives, summoners } = input
  const active = input.ignoreObjectives
    ? []
    : objectives.filter(
        (objective) => passesObjective(featured, objective, summoners) === true
      )
  const allowed = input.candidates
    .filter(
      ({ character }) =>
        character.id !== featured.id &&
        input.allowedFactionIds.includes(character.faction)
    )
    .toSorted(byStrength)
  const meetsActive = ({ character }: QuestTeamCandidate) =>
    active.every(
      (objective) => passesObjective(character, objective, summoners) !== false
    )
  const eligible = allowed.filter(meetsActive)
  const openSlots = Math.max(0, input.deploySlots - 1)
  const picked = eligible.slice(0, openSlots)

  const preferredRoles = preferredQuestRoles(
    objectives,
    active.some((objective) => objective.type === "UseNoSummons")
  )
  const rolePick =
    input.preferRoles === false
      ? undefined
      : addRolePick(featured, picked, eligible, preferredRoles)

  for (const objective of input.ignoreObjectives ? [] : objectives) {
    if (objective.type !== "DamageType") continue
    const type = objective.target ?? ""
    const dealt = (unit: QuestTeamCharacter) => dealsDamageType(unit, type)
    if (dealt(featured) || picked.some(({ character }) => dealt(character))) {
      continue
    }
    const swap = eligible.find(
      (candidate) => !picked.includes(candidate) && dealt(candidate.character)
    )
    if (swap) placeSwap(picked, swap, openSlots, rolePick)
  }

  const team = [
    {
      character: featured,
      featured: true,
      power: input.featuredPower,
      atCap: true,
      aboveCap: null,
      ...input.featuredLevel,
    },
    ...picked.map((candidate) => ({ ...candidate, featured: false })),
  ]
  const powerUnavailable = team.some((member) => member.power === null)
  const badges = objectives.map((objective): QuestObjectiveBadge => {
    if (objective.type === "NoDamageTakenByAnyHero") {
      return { kind: "dependsOnPlay" }
    }
    if (objective.type === "DamageType") {
      const type = objective.target ?? ""
      if (team.some(({ character }) => dealsDamageType(character, type))) {
        return { kind: "met" }
      }
      return eligible.some(({ character }) => dealsDamageType(character, type))
        ? { kind: "notMet" }
        : { kind: "noEligible" }
    }
    const featuredPasses = passesObjective(featured, objective, summoners)
    if (featuredPasses === null) return { kind: "none" }
    if (!featuredPasses) return { kind: "unreachable" }
    return team.every(
      ({ character }) =>
        passesObjective(character, objective, summoners) !== false
    )
      ? { kind: "met" }
      : { kind: "notMet" }
  })

  const option = (candidate: QuestTeamCandidate) => ({
    unitId: candidate.character.id,
    roles: questUnitRoles(candidate.character),
    power: candidate.power,
    atCap: candidate.atCap,
    progression: candidate.progression,
    rank: candidate.rank,
    aboveCap: candidate.aboveCap,
  })
  return {
    members: team.map((member) => ({
      unitId: member.character.id,
      roles: questUnitRoles(member.character),
      featured: member.featured,
      power: member.power,
      atCap: member.atCap,
      progression: member.progression,
      rank: member.rank,
      aboveCap: member.aboveCap,
    })),
    totalPower: powerUnavailable
      ? null
      : team.reduce((sum, member) => sum + (member.power ?? 0), 0),
    eligibleCount: eligible.length,
    eligible: eligible.map(option),
    offObjective: allowed
      .filter((candidate) => !meetsActive(candidate))
      .map(option),
    openSlots,
    badges,
    breakers: objectives.map((objective) =>
      team
        .filter(
          ({ character }) =>
            passesObjective(character, objective, summoners) === false
        )
        .map(({ character }) => character.id)
    ),
    powerUnavailable,
    preferredRoles,
  }
}

/**
 * Picks or unpicks a unit in the options list: unpicking always works, picking only while a slot is
 * free, so the picks never outnumber the battle's open slots.
 */
export function toggleQuestPick(
  picked: readonly string[],
  unitId: string,
  openSlots: number
): string[] {
  if (picked.includes(unitId)) return picked.filter((id) => id !== unitId)
  return picked.length >= openSlots ? [...picked] : [...picked, unitId]
}

/** The power of the featured hero plus the picked options; null when any of them has none. */
export function questPickedPower(
  featuredPower: number | null,
  options: readonly { unitId: string; power: number | null }[],
  picked: readonly string[]
): number | null {
  let total = featuredPower
  for (const option of options) {
    if (!picked.includes(option.unitId)) continue
    total =
      total === null || option.power === null ? null : total + option.power
  }
  return total
}
