import {
  highestReleasedRank,
  Rank,
  rankAt,
  rankIndex,
  type Rank as RankType,
} from "./rank"
import type { Rarity } from "./rarity"

// The 20-step (rarity, stars) ascension path a unit actually walks through — ported 1:1 from V1's
// OrbAscensionCalculator.UPGRADE_PATH state machine. A star count is repeated across a rarity
// boundary (e.g. "Common:TwoStars" then "Uncommon:TwoStars") because promoting rarity alone
// doesn't add a star: it's the same star count presented at the new, higher rarity. Encoded as
// "{Rarity}:{Stars}" strings, so a step is directly usable as a URL param / Select value / React
// key without extra serialization.
export const progressionOrder = [
  "Common:None",
  "Common:OneStar",
  "Common:TwoStars",
  "Uncommon:TwoStars",
  "Uncommon:ThreeStars",
  "Uncommon:FourStars",
  "Rare:FourStars",
  "Rare:FiveStars",
  "Rare:RedOneStar",
  "Epic:RedOneStar",
  "Epic:RedTwoStars",
  "Epic:RedThreeStars",
  "Legendary:RedThreeStars",
  "Legendary:RedFourStars",
  "Legendary:RedFiveStars",
  "Legendary:OneBlueStar",
  "Mythic:OneBlueStar",
  "Mythic:TwoBlueStars",
  "Mythic:ThreeBlueStars",
  "Mythic:MythicWings",
] as const

export type Progression = (typeof progressionOrder)[number]

export const firstProgression: Progression = progressionOrder[0]
export const lastProgression: Progression =
  progressionOrder.at(-1) ?? firstProgression

export const progressionIndex = (value: Progression): number =>
  progressionOrder.indexOf(value)

export const isProgression = (value: string): value is Progression =>
  (progressionOrder as readonly string[]).includes(value)

export const progressionAt = (index: number): Progression =>
  progressionOrder[Math.min(Math.max(index, 0), progressionOrder.length - 1)] ??
  firstProgression

export function progressionRarity(value: Progression): Rarity {
  return value.slice(0, value.indexOf(":")) as Rarity
}

/** Where a unit of the given starting rarity begins: the first step of that rarity on the ladder
 *  (Common, no stars; Uncommon, 2 stars; Rare, 4 stars; Epic, 1 red star; Legendary, 3 red stars;
 *  Mythic, 1 blue star). Matches V1's `initialProgressionIndex` for every character. */
export function startingProgression(rarity: Rarity): Progression {
  const step = progressionOrder.find(
    (value) => progressionRarity(value) === rarity
  )
  if (step === undefined) throw new Error(`Unknown rarity: ${rarity}`)
  return step
}

const progressionStarsIndexBySuffix: Readonly<Record<string, number>> = {
  None: 0,
  OneStar: 1,
  TwoStars: 2,
  ThreeStars: 3,
  FourStars: 4,
  FiveStars: 5,
  RedOneStar: 6,
  RedTwoStars: 7,
  RedThreeStars: 8,
  RedFourStars: 9,
  RedFiveStars: 10,
  OneBlueStar: 11,
  TwoBlueStars: 12,
  ThreeBlueStars: 13,
  MythicWings: 14,
}

export function progressionStarsIndex(value: Progression): number {
  const suffix = value.slice(value.indexOf(":") + 1)
  return progressionStarsIndexBySuffix[suffix] ?? 0
}

const perRankGrowth = 1.252_05
const postDiamond3Growth = 1.1091

function rankCoefficient(rank: RankType): number {
  const rankValue = rankIndex(rank)
  const diamond3Value = rankIndex(Rank.Diamond3)
  if (rankValue <= diamond3Value) {
    return Math.pow(perRankGrowth, rankValue)
  }
  return (
    Math.pow(perRankGrowth, diamond3Value) *
    Math.pow(postDiamond3Growth, rankValue - diamond3Value)
  )
}

export function statAtRank(
  baseStat: number,
  rank: RankType,
  progression: Progression,
  appliedUpgrades = 0
): number {
  const starsMultiplier = 1 + 0.1 * progressionStarsIndex(progression)
  const previousRank = rankAt(rankIndex(rank) - 1)
  return Math.floor(
    baseStat * rankCoefficient(rank) * starsMultiplier +
      baseStat * rankCoefficient(previousRank) * appliedUpgrades
  )
}

// The per-rarity caps below are pinned to the served `progression-rules` dataset by
// game-catalog's `progression-rules.contract.test.ts`.
const maxRankByRarity: Record<Rarity, RankType> = {
  Common: Rank.Iron1,
  Uncommon: Rank.Bronze1,
  Rare: Rank.Silver1,
  Epic: Rank.Gold1,
  Legendary: Rank.Diamond3,
  Mythic: Rank.Adamantine3,
}

export function maxRankForProgression(value: Progression): RankType {
  return maxRankByRarity[progressionRarity(value)]
}

/** `maxRankForProgression` capped at `highestReleasedRank`: the rank cap of a real roster unit
 *  today, for views of roster state rather than planning. */
export function maxReleasedRankForProgression(value: Progression): RankType {
  const cap = maxRankForProgression(value)
  return rankIndex(cap) > rankIndex(highestReleasedRank)
    ? highestReleasedRank
    : cap
}

export function minProgressionForRank(rank: RankType): Progression {
  const target = rankIndex(rank)
  return (
    progressionOrder.find(
      (value) => rankIndex(maxRankForProgression(value)) >= target
    ) ?? lastProgression
  )
}

// The ability-level ceiling per rarity tier — mirrors the backend's `AbilityCaps` table
// (`ProgressionRules.AbilityCapForProgression` in GoalTargetValidationService.cs). An ability
// track can never level past its unit's current rarity cap until the unit Ascends into the next
// tier, which is exactly when a higher target becomes reachable.
export const abilityCapByRarity: Record<Rarity, number> = {
  Common: 8,
  Uncommon: 17,
  Rare: 26,
  Epic: 35,
  Legendary: 50,
  Mythic: 60,
}

/** The highest level any ability track can ever reach — the Mythic-tier cap (currently 60). The
 *  single source of truth for an Ability goal's target-range ceiling. */
export const maxAbilityLevel: number = abilityCapByRarity.Mythic

/** The ability-level ceiling for a unit whose progression is at the given step's rarity tier. */
export function abilityCapForProgression(value: Progression): number {
  return abilityCapByRarity[progressionRarity(value)]
}

/** The unit kinds an ability track belongs to, as goals name them. */
export type AbilityUnitType = "Character" | "Mow"

/** The highest level a Machine of War's ability can be planned to. The game's Mythic cap is 60; the
 *  catalog predicts MoW levels 61-65 (their `mow-upgrade-costs` rungs are marked `predicted`), so
 *  those levels are unconfirmed. Characters stay at `maxAbilityLevel`. */
export const maxMowAbilityLevel = 65

/** The highest level an ability of `unitType` can be planned to. */
export function maxAbilityLevelFor(unitType: AbilityUnitType): number {
  return unitType === "Mow" ? maxMowAbilityLevel : maxAbilityLevel
}

/** True for an ability level above the game's real cap: a MoW level the catalog predicts (61-65), which
 *  the UI marks as unconfirmed. */
export function isPredictedAbilityLevel(
  unitType: AbilityUnitType,
  level: number
): boolean {
  return unitType === "Mow" && level > maxAbilityLevel
}

/** `abilityCapForProgression` for a unit of `unitType`: a Mythic Machine of War reaches the predicted
 *  `maxMowAbilityLevel`. */
export function abilityCapForUnit(
  unitType: AbilityUnitType,
  value: Progression
): number {
  return unitType === "Mow" && progressionRarity(value) === "Mythic"
    ? maxMowAbilityLevel
    : abilityCapForProgression(value)
}

/**
 * The lowest progression whose rarity ability cap is at least `level` — the Ascension target an
 * above-cap Ability goal implies, mirroring `minProgressionForRank`. Levels at or below the
 * Common cap resolve to the first progression; levels above the Mythic cap resolve to the last.
 */
export function minProgressionForAbilityLevel(level: number): Progression {
  return (
    progressionOrder.find(
      (value) => abilityCapForProgression(value) >= level
    ) ?? lastProgression
  )
}

/**
 * The character-level ceiling per rarity tier — a character cannot earn XP past this level until it
 * Ascends into the next tier, which raises the cap. Ported from V1's `maxLevelForRarity`
 * (`plan-teams2/teams2.service.ts`); V1 uses 65 for Mythic, but V2 models the Mythic ceiling as 60
 * (see `maxCharacterLevel`). These values currently coincide with `abilityCapByRarity` except at
 * Mythic, but the two are semantically distinct caps and are kept separate.
 */
export const levelCapByRarity: Record<Rarity, number> = {
  Common: 8,
  Uncommon: 17,
  Rare: 26,
  Epic: 35,
  Legendary: 50,
  Mythic: 60,
}

/** The highest level any character can reach — the Mythic-tier level cap. */
export const maxCharacterLevel: number = levelCapByRarity.Mythic

/** The character-level ceiling for a unit whose progression is at the given step's rarity tier. */
export function levelCapForProgression(value: Progression): number {
  return levelCapByRarity[progressionRarity(value)]
}
