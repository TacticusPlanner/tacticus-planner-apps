import {
  activeUnitFilterCount,
  defaultUnitFilters,
} from "@/features/unit-filters"
import type {
  UnitFilterGoalPresence,
  UnitFilters,
} from "@/features/unit-filters"

export const collectionSorts = [
  "rarity",
  "rank",
  "abilities",
  "shards",
  "power",
] as const
export type CollectionSort = (typeof collectionSorts)[number]
export const defaultCollectionSort: CollectionSort = "rarity"

/** How the listed units are laid out; Table and Showcase join this list later. */
export const collectionLayouts = ["cards", "roster"] as const
export type CollectionLayout = (typeof collectionLayouts)[number]
export const defaultCollectionLayout: CollectionLayout = "cards"

/**
 * Whether units are grouped by faction, listed together across factions, or split into tier
 * sections that follow the sort (by rarity cap for Rarity, Rank and Abilities).
 */
const collectionGroupings = ["faction", "none", "tier"] as const
export type CollectionGrouping = (typeof collectionGroupings)[number]
export const defaultCollectionGrouping: CollectionGrouping = "faction"

/**
 * The order of the faction groups: by the faction's release (its unlock date in the game, which is
 * the game's own order), by how many of its units the player owns, or by the sum of their power.
 */
export const collectionFactionOrders = ["release", "unlocked", "power"] as const
export type CollectionFactionOrder = (typeof collectionFactionOrders)[number]
export const defaultCollectionFactionOrder: CollectionFactionOrder = "release"

/** The sorts whose order has tiers; under the others, Tier grouping lists units as None does. */
const collectionTierSorts = ["rarity", "rank", "abilities"] as const
export type CollectionTierSort = (typeof collectionTierSorts)[number]

export const collectionQuickFilters = [
  "readyToRankUp",
  "needToAscend",
  "canPromote",
  "canAscend",
  "needToLevel",
  "blueStarReady",
  "missingEquipment",
  "abilitiesBehindLevel",
] as const
export type CollectionQuickFilter = (typeof collectionQuickFilters)[number]

/** What the Collection toolbar asks of the list; `null`/empty means "not set". */
export interface CollectionQuery extends UnitFilters {
  search: string
  /** The ids of the player's teams (My Game › Teams) whose units are listed; empty lists every
   *  unit. Picking several lists the units in any of them. */
  teams: string[]
  /** Lists only the units the player has goals for, or only those without (see
   *  `useCollectionGoals`). */
  goals: UnitFilterGoalPresence | null
  /** Lists owned units only: a display setting, kept in `?owned=owned`; the counts are unchanged. */
  hideUnowned: boolean
  quick: CollectionQuickFilter | null
  sort: CollectionSort
  /** The layout; like the sort it is not a filter and Clear filters keeps it. */
  view: CollectionLayout
  /** Grouped by faction, one list across factions, or tier sections; not a filter either. */
  group: CollectionGrouping
  /** The order of the faction groups under Faction grouping; a setting, not a filter. */
  factionOrder: CollectionFactionOrder
}

export const defaultCollectionQuery: CollectionQuery = {
  ...defaultUnitFilters,
  search: "",
  teams: [],
  goals: null,
  hideUnowned: false,
  quick: null,
  sort: defaultCollectionSort,
  view: defaultCollectionLayout,
  group: defaultCollectionGrouping,
  factionOrder: defaultCollectionFactionOrder,
}

const includes =
  <T extends string>(values: readonly T[]) =>
  (value: unknown): value is T =>
    typeof value === "string" && (values as readonly string[]).includes(value)

export const isCollectionSort = includes(collectionSorts)
export const isCollectionLayout = includes(collectionLayouts)
export const isCollectionGrouping = includes(collectionGroupings)
export const isCollectionFactionOrder = includes(collectionFactionOrders)
export const isCollectionQuickFilter = includes(collectionQuickFilters)
export const isCollectionTierSort = includes(collectionTierSorts)

/** What the Filters panel's "Clear filters" resets: every unit filter, Teams and Goals. */
export const clearedPanelFilters: Partial<CollectionQuery> = {
  ...defaultUnitFilters,
  teams: [],
  goals: null,
}

/** How many filters the Filters panel has set: the unit filters, Teams and Goals. */
export function panelFilterCount(query: CollectionQuery): number {
  return (
    activeUnitFilterCount(query) +
    (query.teams.length > 0 ? 1 : 0) +
    (query.goals ? 1 : 0)
  )
}

/**
 * How many filters are active: the search, each standalone filter that is set and the quick
 * filter. The sort, the view, the grouping and the faction order are not filters.
 */
export function activeFilterCount(query: CollectionQuery): number {
  return (
    panelFilterCount(query) +
    (query.search.trim() === "" ? 0 : 1) +
    (query.quick === null ? 0 : 1)
  )
}
