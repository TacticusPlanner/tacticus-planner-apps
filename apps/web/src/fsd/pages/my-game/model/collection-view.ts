import type {
  CharacterStorageModel,
  EquipmentStorageModel,
  MowStorageModel,
  UnitSummons,
  UnlockShardCostStorageModel,
} from "@workspace/game-catalog"
import {
  abilityCapByRarity,
  allianceRank,
  firstRank,
  maxReleasedRankForProgression,
  minProgressionForAbilityLevel,
  minProgressionForRank,
  progressionIndex,
  progressionRarity,
  rankAt,
  rankIndex,
  rarityOrder,
  startingProgression,
} from "@workspace/game-domain"
import type { Alliance, Rank, Rarity, UnitId } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import type { Team } from "@/entities/team"
import type { UnitKind, UnitTileUnit } from "@/entities/unit"
import {
  matchesUnitSearch,
  normalizeSearchText,
  firstDifference,
  required,
} from "@/shared/lib"

import {
  combatProfile,
  range,
  abilityLevelMatcher,
  unitFilterMatcher,
} from "@/features/unit-filters"
import type { CombatProfile } from "@/features/unit-filters"

import {
  collectionQuickFilters,
  defaultCollectionQuery,
  activeFilterCount,
  isCollectionTierSort,
} from "./collection-query"
import type {
  CollectionFactionOrder,
  CollectionQuery,
  CollectionQuickFilter,
  CollectionSort,
  CollectionTierSort,
} from "./collection-query"
import {
  abilitiesBehindLevel,
  blueStarReady,
  canAscend,
  canPromote,
  missingEquipment,
  needToAscend,
  needToLevel,
  orbsForAlliance,
} from "./collection-quick-filters"
import type {
  AscensionLadder,
  QuickFilterUnit,
} from "./collection-quick-filters"

type CatalogCharacter = Pick<
  CharacterStorageModel,
  | "id"
  | "name"
  | "faction"
  | "alliance"
  | "initialRarity"
  | "meleeHits"
  | "meleeDamage"
  | "rangedHits"
  | "rangedDamage"
  | "rangeDistance"
  | "movement"
  | "traits"
  | "activeAbilityDamage"
  | "passiveAbilityDamage"
  | "shardLocations"
  | "equipmentSlots"
  | "summons"
  | "abilities"
>
type CatalogMow = Pick<
  MowStorageModel,
  "id" | "name" | "faction" | "alliance" | "summons" | "abilities"
>
type UnitAbility = CatalogMow["abilities"][number]
type PlayerCharacter = PlayerDataChunkDto<"characters">[number]
type PlayerMow = PlayerDataChunkDto<"mows">[number]
type InventoryShard = PlayerDataChunkDto<"inventory-shards">[number]
type InventoryOrbs = PlayerDataChunkDto<"inventory">["orbs"]

/**
 * Where the player's roster stands: `available` once both the `characters` and `mows` chunks have
 * synced, `notSynced` for a signed-in user missing either (sync writes chunks one at a time, so
 * counting a lone chunk would show every unit of the other kind as unowned and undercount the
 * summary), `anonymous` for a signed-out visitor, and `error` when reading the roster failed.
 */
export type CollectionRosterState =
  "available" | "notSynced" | "anonymous" | "error"

export type CollectionRoster =
  | { state: "anonymous" }
  | { state: "error" }
  | {
      state: "signedIn"
      characters: PlayerCharacter[] | undefined
      mows: PlayerMow[] | undefined
      /** Unowned-unit shard progress; undefined while that chunk has not synced. */
      shards: InventoryShard[] | undefined
    }

export interface CollectionCatalog {
  characters: CatalogCharacter[]
  mows: CatalogMow[]
  unlockShardCosts: Pick<UnlockShardCostStorageModel, "rarity" | "shards">[]
  /** Only the rarity is read, to frame each equipped item. */
  equipmentRarity: ReadonlyMap<
    string,
    Pick<EquipmentStorageModel, "rarity" | "isRelic">
  >
}

export interface CollectionLabels {
  /** The localized unit name; `fallback` is the catalog's English name. */
  unitName: (kind: UnitKind, unitId: string, fallback: string) => string
  factionName: (factionId: string) => string
  /** The unit's other names the search matches too (see `useUnitSearchNames`); the search also
   *  matches the start of a word of the faction's name (`matchesUnitSearch`). */
  searchNames?: (unitId: string) => readonly string[]
  locale: string
}

/**
 * What the quick filters read beyond the roster. A quick filter whose input is missing matches no
 * unit; the caller only selects one once its data is available.
 */
export interface CollectionExtras {
  /** Can ascend and Blue star ready: the catalog's ascension cost ladder. */
  ladder?: AscensionLadder
  /** Can ascend and Blue star ready: the player's orbs, per alliance. */
  orbs?: InventoryOrbs
  /** Ready to rank up: the owned characters whose current rank the inventory can finish. */
  rankUpReady?: ReadonlySet<string>
  /** Power sort and the Faction power order: an owned unit's in-game power, null when unavailable
   *  (it then sorts last, and adds nothing to its faction's power). */
  power?: CollectionPower
  /** The faction orders: each faction's release (unlock) time in ms, from the factions dataset. A
   *  faction missing here is released after every known one. */
  factionRelease?: ReadonlyMap<string, number>
  /** The Teams filter: the player's teams; a picked team missing here lists none of its units. */
  teams?: readonly CollectionTeam[]
  /** The Goals filter: the units the player has goals for; missing reads as none. */
  goalUnitIds?: ReadonlySet<string>
}

/** A team's members as the Teams filter reads them (its Incursion MoWs pick Incursions, not units). */
type CollectionTeam = Pick<Team, "id" | "characterIds" | "mowIds">

/** Computes an owned unit's in-game power (see `@/shared/unit-power`). */
export interface CollectionPower {
  character: (record: PlayerCharacter) => number | null
  mow: (record: PlayerMow) => number | null
}

export interface CollectionFactionGroup {
  factionId: string
  factionName: string
  alliance: Alliance
  units: UnitTileUnit[]
  /** Owned units in this faction; the header shows it against `total`. */
  owned: number
  /** Matching units in this faction, counting unowned ones hidden by Hide unowned. */
  total: number
}

/** A listed unit with its faction, for the list shown while faction grouping is off. */
export interface CollectionListedUnit {
  unit: UnitTileUnit
  factionId: string
  factionName: string
}

/**
 * What a tier section holds. Owned units fall in the tier of their rarity (Rarity sort), of the
 * rarity whose ability cap their higher ability level needs (Abilities sort), or, for characters, of
 * the rarity whose rank cap their rank needs (Rank sort); Rank and Abilities carry the range between
 * the previous rarity's cap and this one's. Unowned units get a section, and so do owned Machines of
 * War under Rank, as they have no rank.
 */
export type CollectionTier =
  | { kind: "rarity"; rarity: Rarity }
  | { kind: "rank"; rarity: Rarity; from: Rank; to: Rank }
  | { kind: "abilities"; rarity: Rarity; from: number; to: number }
  | { kind: "mows" }
  | { kind: "locked" }

export interface CollectionTierSection {
  /** Stable for a section: `rarity:Epic`, `mows` or `locked`. */
  id: string
  tier: CollectionTier
  /** In the list's order, as without grouping. */
  units: CollectionListedUnit[]
}

/** The one structure the page renders and the owned summary is derived from. */
export interface CollectionView {
  rosterState: CollectionRosterState
  groups: CollectionFactionGroup[]
  /** The same units across factions, in one order: owned by the sort, then nearest to unlock. */
  units: CollectionListedUnit[]
  /** Tier grouping only (empty otherwise): the same units in tier sections, highest tier first,
   *  then (Rank only) owned Machines of War, then unowned units. */
  tiers: CollectionTierSection[]
  owned: number
  total: number
  /** A search, filter or quick filter narrowed the list, so the counts cover matching units only. */
  filtered: boolean
  /** The query actually applied: the given one without the parts this roster cannot apply. The
   *  toolbar shows this, so it never marks as selected a value that does not narrow the list. */
  query: CollectionQuery
  /** How many units each quick filter would list with the other filters as they are (0 without a
   *  roster). Shown on its chip, so a player sees the size of each list before picking it. */
  quickCounts: Record<CollectionQuickFilter, number>
}

/** A row before its catalog `summons` and `abilities` are added. */
type UnsummonedRow = Omit<CollectionRow, "summons" | "abilityTags">

interface CollectionRow {
  unit: UnitTileUnit
  factionId: string
  alliance: Alliance
  /** The catalog (English) name, searched alongside the localized one. */
  catalogName: string
  /** The rarity the Rarity filter matches: current when owned, starting for an unowned character. */
  rarity: Rarity | undefined
  /** Owned rows sort by these, descending. */
  progression: number
  rank: number
  abilities: number
  /** Abilities tiers: the higher of the two ability levels, or -1 when unowned. */
  topAbility: number
  /** Power sort: the in-game power, or -1 when unowned or unavailable. */
  power: number
  /** Shards sort: 1 at or past one blue star (ranked by mythic shards), else 0 (by shards). */
  shardTier: number
  shardCount: number
  /** Unowned rows sort by this, descending: the share of the unlock cost already held, or -1. */
  unlock: number
  /** What its abilities can summon (catalog `summons`); the Summons filter reads it. */
  summons: UnitSummons
  /** Its curated ability tags (catalog `abilities`); the Ability filters read them. */
  abilityTags: readonly UnitAbility[]
  /** Owned rows only: what the quick filters read. */
  quick?: QuickFilterUnit
  /** Characters only (owned or not): what the combat filters read. */
  combat?: CombatProfile
}

const blueStarIndex = progressionIndex("Legendary:OneBlueStar")

export function buildCollectionView(
  catalog: CollectionCatalog,
  roster: CollectionRoster,
  labels: CollectionLabels,
  query: CollectionQuery = defaultCollectionQuery,
  extras: CollectionExtras = {}
): CollectionView {
  const rosterState: CollectionRosterState =
    roster.state === "signedIn"
      ? roster.characters === undefined || roster.mows === undefined
        ? "notSynced"
        : "available"
      : roster.state
  const owned =
    roster.state === "signedIn" && rosterState === "available"
      ? roster
      : undefined
  const ownedCharacters = byUnitId(owned?.characters)
  const ownedMows = byUnitId(owned?.mows)
  const shards = owned?.shards ? byUnitId(owned.shards) : undefined
  const unlockCost = new Map(
    catalog.unlockShardCosts.map((cost) => [cost.rarity, cost.shards])
  )

  const rows: CollectionRow[] = [
    ...catalog.characters.map((character) => {
      const record = ownedCharacters.get(character.id)
      const name = labels.unitName("character", character.id, character.name)
      const row = record
        ? ownedCharacterRow(
            character,
            record,
            name,
            catalog,
            extras.power?.character(record) ?? -1
          )
        : unownedRow("character", character, name, {
            rarity: character.initialRarity,
            unlockShards: unlockCost.get(character.initialRarity),
            shards,
          })
      return {
        ...row,
        summons: character.summons,
        abilityTags: character.abilities,
        combat: combatProfile(character),
      }
    }),
    ...catalog.mows.map((mow) => {
      const record = ownedMows.get(mow.id)
      const name = labels.unitName("mow", mow.id, mow.name)
      const row = record
        ? ownedMowRow(mow, record, name, extras.power?.mow(record) ?? -1)
        : unownedRow("mow", mow, name, { shards })
      return { ...row, summons: mow.summons, abilityTags: mow.abilities }
    }),
  ]

  const effective = appliedQuery(query, rosterState)
  const matches = rowMatcher(effective, extras, labels)
  const quickCounts = Object.fromEntries(
    collectionQuickFilters.map((quick) => [quick, 0])
  ) as Record<CollectionQuickFilter, number>
  if (rosterState === "available") {
    const matchesBesidesQuick = rowMatcher(
      { ...effective, quick: null },
      extras,
      labels
    )
    for (const row of rows) {
      if (!matchesBesidesQuick(row)) continue
      for (const quick of collectionQuickFilters) {
        if (matchesQuick(row, quick, extras)) quickCounts[quick] += 1
      }
    }
  }

  const factions = new Map<
    string,
    { group: CollectionFactionGroup; rows: CollectionRow[] }
  >()
  const totals = new Map<string, number>()
  let total = 0
  for (const row of rows) {
    if (!matches(row)) continue
    total += 1
    totals.set(row.factionId, (totals.get(row.factionId) ?? 0) + 1)
    // Hide unowned only hides units: the counts above still include them.
    if (effective.hideUnowned && row.unit.data.state !== "owned") continue
    let faction = factions.get(row.factionId)
    if (!faction) {
      faction = {
        group: {
          factionId: row.factionId,
          factionName: labels.factionName(row.factionId),
          alliance: row.alliance,
          units: [],
          owned: 0,
          total: 0,
        },
        rows: [],
      }
      factions.set(row.factionId, faction)
    }
    faction.rows.push(row)
  }

  const compareNames = (a: string, b: string) =>
    a.localeCompare(b, labels.locale)
  const compareOwned = ownedComparator(query.sort)
  const groups = [...factions.values()]
    .map(({ group, rows: factionRows }) => {
      const units = factionRows
        .toSorted((a, b) => compareRows(a, b, compareOwned, compareNames))
        .map((row) => row.unit)
      return {
        group: {
          ...group,
          units,
          owned: units.filter((unit) => unit.data.state === "owned").length,
          total: required(totals.get(group.factionId), "faction total"),
        },
        power: factionRows.reduce(
          (sum, row) => sum + Math.max(row.power, 0),
          0
        ),
      }
    })
    .toSorted(
      factionGroupComparator(
        effective.factionOrder,
        extras.factionRelease,
        compareNames
      )
    )
    .map(({ group }) => group)

  // The ungrouped order: the same comparator as within a faction, across every listed faction.
  const sorted = [...factions.values()]
    .flatMap(({ group, rows: factionRows }) =>
      factionRows.map((row) => ({
        row,
        listed: {
          unit: row.unit,
          factionId: row.factionId,
          factionName: group.factionName,
        },
      }))
    )
    .toSorted((a, b) => compareRows(a.row, b.row, compareOwned, compareNames))
  const units = sorted.map(({ listed }) => listed)
  const tiers =
    effective.group === "tier" ? tierSections(sorted, effective.sort) : []

  const ownedCount = groups.reduce((count, group) => count + group.owned, 0)

  return {
    rosterState,
    groups,
    units,
    tiers,
    owned: ownedCount,
    total,
    filtered: activeFilterCount(effective) > 0,
    query: effective,
    quickCounts,
  }
}

/**
 * Each faction's release time in ms, from the catalog's `factions` (a module-level selector); a
 * faction whose unlock date does not parse is left out, so it sorts after the known ones.
 */
export function toFactionRelease(
  factions: readonly { id: string; unlockDateUtc: string }[]
): Map<string, number> {
  return new Map(
    factions
      .map(
        (faction) => [faction.id, Date.parse(faction.unlockDateUtc)] as const
      )
      .filter(([, time]) => !Number.isNaN(time))
  )
}

/** A faction group with the figures the faction orders read. */
interface OrderedFactionGroup {
  group: CollectionFactionGroup
  /** The summed power of its listed owned units (unknown power adds nothing). */
  power: number
}

/**
 * Orders the faction groups. Release date follows the factions' unlock dates (the game's order),
 * with a faction the dataset does not know after the known ones, then by alliance and name. Units
 * unlocked and Faction power put the highest first and break ties by release date.
 */
function factionGroupComparator(
  order: CollectionFactionOrder,
  release: ReadonlyMap<string, number> | undefined,
  compareNames: (a: string, b: string) => number
): (a: OrderedFactionGroup, b: OrderedFactionGroup) => number {
  const released = (id: string) => release?.get(id) ?? Number.POSITIVE_INFINITY
  // Two unknown factions differ by NaN (Infinity - Infinity), which `firstDifference` skips.
  const byRelease = (a: OrderedFactionGroup, b: OrderedFactionGroup) =>
    firstDifference(
      released(a.group.factionId) - released(b.group.factionId),
      allianceRank(a.group.alliance) - allianceRank(b.group.alliance),
      compareNames(a.group.factionName, b.group.factionName)
    )
  switch (order) {
    case "release":
      return byRelease
    case "unlocked":
      return (a, b) =>
        firstDifference(b.group.owned - a.group.owned, byRelease(a, b))
    case "power":
      return (a, b) => firstDifference(b.power - a.power, byRelease(a, b))
  }
}

/**
 * The query without the parts this roster cannot apply. Without a roster nothing is owned, so the
 * roster-dependent parts cannot apply; they stay in the URL and apply once the roster arrives. Tier
 * grouping needs a sort with tiers; under Shards and Power the units are listed as with None.
 */
function appliedQuery(
  query: CollectionQuery,
  rosterState: CollectionRosterState
): CollectionQuery {
  const applicable: CollectionQuery =
    rosterState === "available"
      ? query
      : {
          ...query,
          rankMin: null,
          rankMax: null,
          starsMin: null,
          starsMax: null,
          ability1Min: null,
          ability1Max: null,
          ability2Min: null,
          ability2Max: null,
          hideUnowned: false,
          quick: null,
        }
  return applicable.group === "tier" && !isCollectionTierSort(applicable.sort)
    ? { ...applicable, group: "none" }
    : applicable
}

function rowMatcher(
  query: CollectionQuery,
  extras: CollectionExtras,
  { locale, factionName, searchNames = () => [] }: CollectionLabels
): (row: CollectionRow) => boolean {
  const needle = normalizeSearchText(query.search, locale)
  const low = query.rankMin === null ? -1 : rankIndex(query.rankMin)
  const high =
    query.rankMax === null ? Number.POSITIVE_INFINITY : rankIndex(query.rankMax)
  // A range set backwards still means the ranks between its two ends.
  const rankMin = Math.min(low, high)
  const rankMax = Math.max(low, high)
  const rankRange = query.rankMin !== null || query.rankMax !== null
  const stars = range(
    query.starsMin === null ? null : progressionIndex(query.starsMin),
    query.starsMax === null ? null : progressionIndex(query.starsMax)
  )
  const abilityLevels = abilityLevelMatcher(query)
  const matchesUnit = unitFilterMatcher(query)
  const teamUnits =
    query.teams.length > 0 ? teamUnitIds(query.teams, extras.teams) : null

  return (row) => {
    const isOwned = row.unit.data.state === "owned"
    if (
      !matchesUnitSearch(
        {
          names: [
            row.unit.name,
            row.catalogName,
            ...searchNames(row.unit.unitId),
          ],
          factionName: factionName(row.factionId),
        },
        needle,
        locale
      )
    ) {
      return false
    }
    if (!matchesUnit({ ...row, kind: row.unit.kind })) return false
    if (teamUnits && !teamUnits.has(row.unit.unitId)) return false
    if (query.goals !== null) {
      const hasGoals = extras.goalUnitIds?.has(row.unit.unitId) ?? false
      if (hasGoals !== (query.goals === "with")) return false
    }
    if (
      rankRange &&
      (!isOwned ||
        row.unit.kind !== "character" ||
        row.rank < rankMin ||
        row.rank > rankMax)
    ) {
      return false
    }
    if (stars && (!isOwned || !stars(row.progression))) return false
    if (
      abilityLevels &&
      (row.unit.data.state !== "owned" ||
        !abilityLevels(row.unit.data.abilityLevels))
    ) {
      return false
    }
    if (query.quick !== null && !matchesQuick(row, query.quick, extras))
      return false
    return true
  }
}

/** Every character and MoW in any of the picked teams, each once. */
function teamUnitIds(
  picked: readonly string[],
  teams: readonly CollectionTeam[] = []
): ReadonlySet<string> {
  const ids = new Set(picked)
  return new Set(
    teams
      .filter((team) => ids.has(team.id))
      .flatMap((team) => [...team.characterIds, ...team.mowIds])
  )
}

function matchesQuick(
  row: CollectionRow,
  quick: NonNullable<CollectionQuery["quick"]>,
  extras: CollectionExtras
): boolean {
  const unit = row.quick
  if (!unit) return false
  switch (quick) {
    case "needToAscend":
      return needToAscend(unit)
    case "needToLevel":
      return needToLevel(unit)
    case "canPromote":
    case "canAscend":
    case "blueStarReady": {
      if (!extras.ladder) return false
      const rule =
        quick === "canPromote"
          ? canPromote
          : quick === "canAscend"
            ? canAscend
            : blueStarReady
      return rule(
        unit,
        extras.ladder,
        orbsForAlliance(extras.orbs, row.alliance)
      )
    }
    case "missingEquipment":
      return missingEquipment(unit)
    case "abilitiesBehindLevel":
      return abilitiesBehindLevel(unit)
    case "readyToRankUp":
      return extras.rankUpReady?.has(row.unit.unitId) ?? false
  }
}

/**
 * Splits the sorted list into tier sections, keeping its order inside each: owned units by tier,
 * highest first, then the unowned units. Under Rank, owned Machines of War (which have no rank) get
 * a section of their own before the unowned units.
 */
function tierSections(
  sorted: readonly { row: CollectionRow; listed: CollectionListedUnit }[],
  sort: CollectionSort
): CollectionTierSection[] {
  if (!isCollectionTierSort(sort)) return []
  const characters = new Map<Rarity, CollectionListedUnit[]>()
  const mows: CollectionListedUnit[] = []
  const locked: CollectionListedUnit[] = []
  for (const { row, listed } of sorted) {
    if (row.unit.data.state !== "owned") locked.push(listed)
    // Machines of War have no rank, so under Rank they get their own section.
    else if (row.unit.kind === "mow" && sort === "rank") mows.push(listed)
    else {
      const rarity = tierRarity(row, sort)
      const section = characters.get(rarity)
      if (section) section.push(listed)
      else characters.set(rarity, [listed])
    }
  }
  const sections: CollectionTierSection[] = rarityOrder
    .toReversed()
    .flatMap((rarity) => {
      const sectionUnits = characters.get(rarity)
      return sectionUnits
        ? [
            {
              id: `rarity:${rarity}`,
              tier: tierFor(sort, rarity),
              units: sectionUnits,
            },
          ]
        : []
    })
  if (mows.length > 0)
    sections.push({ id: "mows", tier: { kind: "mows" }, units: mows })
  if (locked.length > 0)
    sections.push({ id: "locked", tier: { kind: "locked" }, units: locked })
  return sections
}

/** The rarity whose cap bounds an owned unit's place in the sort (Rank: characters only). */
function tierRarity(row: CollectionRow, sort: CollectionTierSort): Rarity {
  switch (sort) {
    case "rarity":
      return required(row.rarity, "owned rarity")
    case "rank":
      return progressionRarity(minProgressionForRank(rankAt(row.rank)))
    case "abilities":
      return progressionRarity(minProgressionForAbilityLevel(row.topAbility))
  }
}

const rankCap = (rarity: Rarity): Rank =>
  maxReleasedRankForProgression(startingProgression(rarity))

function tierFor(sort: CollectionTierSort, rarity: Rarity): CollectionTier {
  const previous = rarityOrder[rarityOrder.indexOf(rarity) - 1]
  switch (sort) {
    case "rarity":
      return { kind: "rarity", rarity }
    case "rank":
      return {
        kind: "rank",
        rarity,
        from: previous ? rankAt(rankIndex(rankCap(previous)) + 1) : firstRank,
        to: rankCap(rarity),
      }
    case "abilities":
      return {
        kind: "abilities",
        rarity,
        from: previous ? abilityCapByRarity[previous] + 1 : 1,
        to: abilityCapByRarity[rarity],
      }
  }
}

type OwnedComparator = (a: CollectionRow, b: CollectionRow) => number

/** The Rarity order, which is also every other sort's tie-break. */
const byRarity: OwnedComparator = (a, b) =>
  firstDifference(b.progression - a.progression, b.rank - a.rank)

function ownedComparator(sort: CollectionSort): OwnedComparator {
  switch (sort) {
    case "rarity":
      return byRarity
    case "rank":
      // Machines of War carry rank -1, so they follow the group's characters.
      return (a, b) => firstDifference(b.rank - a.rank, byRarity(a, b))
    case "abilities":
      return (a, b) =>
        firstDifference(b.abilities - a.abilities, byRarity(a, b))
    case "shards":
      return (a, b) =>
        firstDifference(
          b.shardTier - a.shardTier,
          b.shardCount - a.shardCount,
          byRarity(a, b)
        )
    case "power":
      return (a, b) => firstDifference(b.power - a.power, byRarity(a, b))
  }
}

function compareRows(
  a: CollectionRow,
  b: CollectionRow,
  compareOwned: OwnedComparator,
  compareNames: (a: string, b: string) => number
): number {
  const aOwned = a.unit.data.state === "owned"
  const bOwned = b.unit.data.state === "owned"
  if (aOwned !== bOwned) return aOwned ? -1 : 1
  const byProgress = aOwned ? compareOwned(a, b) : b.unlock - a.unlock
  if (byProgress !== 0) return byProgress
  return compareNames(a.unit.name, b.unit.name)
}

function byUnitId<T extends { unitId: string }>(
  records: T[] | undefined
): Map<string, T> {
  return new Map((records ?? []).map((record) => [record.unitId, record]))
}

/** Sort and filter keys shared by owned characters and Machines of War. */
function ownedKeys(record: PlayerCharacter | PlayerMow) {
  const index = progressionIndex(record.progressionIndex)
  const abilityLevels: [number, number] = [
    record.abilities[0]?.level ?? 1,
    record.abilities[1]?.level ?? 1,
  ]
  const pastBlueStar = index >= blueStarIndex
  return {
    progression: index,
    rarity: progressionRarity(record.progressionIndex),
    abilityLevels,
    abilities: abilityLevels[0] + abilityLevels[1],
    topAbility: Math.max(...abilityLevels),
    shardTier: pastBlueStar ? 1 : 0,
    shardCount: pastBlueStar ? record.mythicShards : record.shards,
    unlock: -1,
  }
}

function ownedCharacterRow(
  character: CatalogCharacter,
  record: PlayerCharacter,
  name: string,
  catalog: CollectionCatalog,
  power: number
): UnsummonedRow {
  const { abilityLevels, ...keys } = ownedKeys(record)
  return {
    ...keys,
    power,
    factionId: character.faction,
    alliance: character.alliance,
    catalogName: character.name,
    rank: rankIndex(record.rank),
    quick: {
      kind: "character",
      progression: record.progressionIndex,
      rank: record.rank,
      xpLevel: record.xpLevel,
      shards: record.shards,
      mythicShards: record.mythicShards,
      abilityLevels,
      equipped: record.equippedItems.length,
      equipmentSlots: character.equipmentSlots.length,
    },
    unit: {
      kind: "character",
      unitId: character.id,
      name,
      data: {
        state: "owned",
        progression: record.progressionIndex,
        rank: record.rank,
        xpLevel: record.xpLevel,
        // Tacticus lists a character's active ability first, then its passive.
        abilityLevels,
        equipment: record.equippedItems.map((item) => ({
          equipmentId: item.equipmentId,
          rarity: catalog.equipmentRarity.get(item.equipmentId)?.rarity,
          isRelic: catalog.equipmentRarity.get(item.equipmentId)?.isRelic,
          level: item.level,
        })),
        shards: record.shards,
        mythicShards: record.mythicShards,
      },
    },
  }
}

function ownedMowRow(
  mow: CatalogMow,
  record: PlayerMow,
  name: string,
  power: number
): UnsummonedRow {
  const { abilityLevels, ...keys } = ownedKeys(record)
  return {
    ...keys,
    power,
    factionId: mow.faction,
    alliance: mow.alliance,
    catalogName: mow.name,
    // Machines of War have no rank; they tie on it and fall through to name.
    rank: -1,
    quick: {
      kind: "mow",
      progression: record.progressionIndex,
      shards: record.shards,
      mythicShards: record.mythicShards,
    },
    unit: {
      kind: "mow",
      unitId: mow.id,
      name,
      data: {
        state: "owned",
        progression: record.progressionIndex,
        // Primary ability first, then secondary.
        abilityLevels,
        shards: record.shards,
        mythicShards: record.mythicShards,
      },
    },
  }
}

function unownedRow(
  kind: UnitKind,
  unit: { id: UnitId; name?: string; faction: string; alliance: Alliance },
  name: string,
  {
    rarity,
    unlockShards,
    shards,
  }: {
    rarity?: Rarity
    unlockShards?: number
    shards: Map<string, InventoryShard> | undefined
  }
): UnsummonedRow {
  const inventory = shards?.get(unit.id)
  const held = inventory?.amount ?? 0
  return {
    factionId: unit.faction,
    alliance: unit.alliance,
    catalogName: unit.name ?? "",
    // An unowned character matches the Rarity filter on its starting rarity; an unowned Machine
    // of War has none in the catalog, so it never matches a set Rarity filter.
    rarity,
    progression: -1,
    rank: -1,
    abilities: -1,
    topAbility: -1,
    power: -1,
    shardTier: -1,
    shardCount: -1,
    // Nearest to unlock first; units with no unlock cost or no shard data go after those with one.
    unlock:
      shards && unlockShards !== undefined && unlockShards > 0
        ? Math.min(1, held / unlockShards)
        : -1,
    unit: {
      kind,
      unitId: unit.id,
      name,
      data: {
        state: "unowned",
        rarity,
        unlockShards,
        // A unit missing from a synced shard inventory has none; no inventory at all means the
        // count is unknown and the tile shows none.
        shards: shards ? held : undefined,
        mythicShards: shards ? (inventory?.mythicAmount ?? 0) : undefined,
      },
    },
  }
}
