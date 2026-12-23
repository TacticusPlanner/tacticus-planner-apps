import { useCallback, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router"

import {
  UNIT_FILTER_PARAMS,
  applyParamFixes,
  paramReader,
  readUnitFilters,
  serializeUnitFilter,
} from "@/features/unit-filters"
import type { ParamFixes, UnitFilterOptions } from "@/features/unit-filters"
import { storedPreference, usePersistedSelection } from "@/shared/lib"
import type { StoredPreference } from "@/shared/lib"

import {
  defaultCollectionFactionOrder,
  defaultCollectionGrouping,
  defaultCollectionLayout,
  defaultCollectionQuery,
  defaultCollectionSort,
  isCollectionFactionOrder,
  isCollectionGrouping,
  isCollectionLayout,
  isCollectionQuickFilter,
  isCollectionSort,
} from "./collection-query"
import type {
  CollectionFactionOrder,
  CollectionGrouping,
  CollectionLayout,
  CollectionQuery,
  CollectionQuickFilter,
  CollectionSort,
} from "./collection-query"

/** The parts of the query the URL carries; the quick filter is remembered in the browser instead. */
type UrlQueryKey = Exclude<keyof CollectionQuery, "quick">

/** The query parameter each part of the query lives in. */
const PARAM = {
  ...UNIT_FILTER_PARAMS,
  search: "q",
  teams: "team",
  hasGoals: "goals",
  hideUnowned: "owned",
  sort: "sort",
  view: "view",
  group: "group",
  factionOrder: "factions",
} as const satisfies Record<UrlQueryKey, string>

/** The value of `?owned=` that hides unowned units; any other value is dropped from the URL. */
const HIDE_UNOWNED_VALUE = "owned"
const isHideUnownedValue = (
  value: string
): value is typeof HIDE_UNOWNED_VALUE => value === HIDE_UNOWNED_VALUE

/** The value of `?goals=` that lists only units with goals; any other value is dropped. */
const HAS_GOALS_VALUE = "has"
const isHasGoalsValue = (value: string): value is typeof HAS_GOALS_VALUE =>
  value === HAS_GOALS_VALUE

const SORT_STORAGE_KEY = storedPreference("collection", "sort")
const VIEW_STORAGE_KEY = storedPreference("collection", "view")
const GROUP_STORAGE_KEY = storedPreference("collection", "group")
const FACTION_ORDER_STORAGE_KEY = storedPreference("collection", "factionOrder")
const QUICK_STORAGE_KEY = storedPreference("collection", "quick")

/** The stored quick filter; `""` is none. */
type RememberedQuick = CollectionQuickFilter | ""
const isRememberedQuick = (value: unknown): value is RememberedQuick =>
  value === "" || (typeof value === "string" && isCollectionQuickFilter(value))

/** The parts of the query that are display settings, not filters: Clear filters keeps them. */
const SETTINGS = new Set<keyof CollectionQuery>([
  "sort",
  "view",
  "group",
  "factionOrder",
  "hideUnowned",
])

/** Every part of the query at its default except the settings. */
const CLEARED_FILTERS: Partial<CollectionQuery> = Object.fromEntries(
  Object.entries(defaultCollectionQuery).filter(
    ([key]) => !SETTINGS.has(key as keyof CollectionQuery)
  )
)

/** What the browser remembers for the parts the URL does not carry. */
interface RememberedSettings {
  sort: CollectionSort
  view: CollectionLayout
  group: CollectionGrouping
  factionOrder: CollectionFactionOrder
  quick: CollectionQuickFilter | null
}

/**
 * The picked teams: while the player's team ids are unknown (`undefined`, still loading or not
 * readable) every id is kept as it is; once known, an id that is not one of them (a deleted team,
 * another player's) is dropped from the URL.
 */
function readTeams(
  params: URLSearchParams,
  teamIds: readonly string[] | undefined,
  many: ReturnType<typeof paramReader>["many"]
): string[] {
  if (teamIds === undefined) {
    const raw = params.get(PARAM.teams)
    return raw === null ? [] : raw.split(",").filter((id) => id !== "")
  }
  const known = new Set(teamIds)
  return many(PARAM.teams, (id: string): id is string => known.has(id))
}

/**
 * The query the URL holds, read in one pass, and the fixes that make the URL say the same: an
 * invalid value is removed, a list keeps only its valid items, and a range set backwards is swapped.
 * The values only the catalog can check (factions, the combat filters' numbers, damage types,
 * traits and shard sources) are kept as they are and not applied while `options` is `undefined`;
 * the picked teams likewise while `teamIds` is `undefined`.
 */
function readCollectionQuery(
  params: URLSearchParams,
  options: UnitFilterOptions | undefined,
  teamIds: readonly string[] | undefined,
  remembered: RememberedSettings
): { query: CollectionQuery; fixes: ParamFixes } {
  const fixes: ParamFixes = {}
  const { one, many } = paramReader(params, fixes)
  const query: CollectionQuery = {
    ...readUnitFilters(params, options, fixes),
    search: params.get(PARAM.search) ?? "",
    teams: readTeams(params, teamIds, many),
    hasGoals: one(PARAM.hasGoals, isHasGoalsValue) !== null,
    hideUnowned: one(PARAM.hideUnowned, isHideUnownedValue) !== null,
    quick: remembered.quick,
    sort: one(PARAM.sort, isCollectionSort) ?? remembered.sort,
    view: one(PARAM.view, isCollectionLayout) ?? remembered.view,
    group: one(PARAM.group, isCollectionGrouping) ?? remembered.group,
    factionOrder:
      one(PARAM.factionOrder, isCollectionFactionOrder) ??
      remembered.factionOrder,
  }
  return { query, fixes }
}

/** The parts the URL carries as their own text, and the default each is left out of the URL at. */
const TEXT_PART_DEFAULTS: Partial<Record<keyof CollectionQuery, string>> = {
  search: "",
  sort: defaultCollectionSort,
  view: defaultCollectionLayout,
  group: defaultCollectionGrouping,
  factionOrder: defaultCollectionFactionOrder,
}

/** A query part as its URL value; `null` removes the parameter (the part is at its default). */
function serialize<K extends keyof CollectionQuery>(
  key: K,
  value: CollectionQuery[K]
): string | null {
  if (key === "hideUnowned") return value === true ? HIDE_UNOWNED_VALUE : null
  if (key === "hasGoals") return value === true ? HAS_GOALS_VALUE : null
  const textDefault = TEXT_PART_DEFAULTS[key]
  if (textDefault !== undefined)
    return value === textDefault ? null : (value as string)
  return serializeUnitFilter(value as never)
}

/**
 * A remembered selection, or (`persist: false`) one that starts at the remembered value and then
 * lives only in this mounted page, so a page showing someone else's data never writes the
 * viewer's settings.
 */
function useSelection<T extends string>(
  preference: StoredPreference,
  isValid: (value: unknown) => value is T,
  fallback: T,
  persist: boolean
): [T, (next: T) => void] {
  const stored = usePersistedSelection(preference, isValid, fallback)
  const local = useState<T>(stored[0])
  return persist ? stored : local
}

export interface CollectionQueryState {
  query: CollectionQuery
  /** Changes the given parts in one history replacement; a new sort, view, grouping, faction order
   *  or quick filter is also remembered (the quick filter only in the browser, not the URL). */
  update: (patch: Partial<CollectionQuery>) => void
  /** Removes the search, every filter and the quick filter in one replacement; keeps the settings
   *  (sort, view, grouping, faction order, and hiding unowned units). */
  clear: () => void
}

/**
 * The Collection toolbar's state, owned by the URL (`?q=&team=&goals=&alliance=&faction=&rarity=&rankMin=
 * &rankMax=&starsMin=&starsMax=&owned=&kind=&summons=&abilityRole=&abilityTarget=&abilityAttack=&attack=&hitsMin=&hitsMax=&move=&rangeMin=&rangeMax=
 * &damage=&trait=&source=&sort=&view=&group=&factions=`) so reload, Back and shared links restore it. Invalid
 * values are dropped from the URL (a list keeps its valid items) and a backwards range is swapped.
 * `options` validates the values only the catalog knows; while it is `undefined` (catalog loading)
 * those raw values are kept and not applied yet. `teamIds` (the player's teams) validates `?team=`
 * the same way: `undefined` until they are read (loading, signed out) keeps the ids. The last selected sort, view, grouping and faction order are
 * remembered in this browser and apply when the URL carries none; a value arriving in a link is
 * shown without being remembered. The quick filter is remembered in this browser only, not in the
 * URL. With `persist: false` (a roster shared by link) the remembered values are read but never
 * written: changes last while the page is open.
 */
export function useCollectionQuery(
  options: UnitFilterOptions | undefined,
  teamIds?: readonly string[],
  { persist = true }: { persist?: boolean } = {}
): CollectionQueryState {
  const [params, setParams] = useSearchParams()
  const [rememberedSort, rememberSort] = useSelection<CollectionSort>(
    SORT_STORAGE_KEY,
    isCollectionSort,
    defaultCollectionSort,
    persist
  )
  const [rememberedView, rememberView] = useSelection<CollectionLayout>(
    VIEW_STORAGE_KEY,
    isCollectionLayout,
    defaultCollectionLayout,
    persist
  )
  const [rememberedGroup, rememberGroup] = useSelection<CollectionGrouping>(
    GROUP_STORAGE_KEY,
    isCollectionGrouping,
    defaultCollectionGrouping,
    persist
  )
  const [rememberedFactionOrder, rememberFactionOrder] =
    useSelection<CollectionFactionOrder>(
      FACTION_ORDER_STORAGE_KEY,
      isCollectionFactionOrder,
      defaultCollectionFactionOrder,
      persist
    )
  const [rememberedQuick, rememberQuick] = useSelection<RememberedQuick>(
    QUICK_STORAGE_KEY,
    isRememberedQuick,
    "",
    persist
  )
  const { query, fixes } = useMemo(
    () =>
      readCollectionQuery(params, options, teamIds, {
        sort: rememberedSort,
        view: rememberedView,
        group: rememberedGroup,
        factionOrder: rememberedFactionOrder,
        quick: rememberedQuick || null,
      }),
    [
      params,
      options,
      teamIds,
      rememberedSort,
      rememberedView,
      rememberedGroup,
      rememberedFactionOrder,
      rememberedQuick,
    ]
  )

  // One replacement for every fix, so fixes to several parameters cannot overwrite each other.
  const fixesKey = Object.keys(fixes).length > 0 ? JSON.stringify(fixes) : ""
  useEffect(() => {
    if (!fixesKey) return
    const pending = JSON.parse(fixesKey) as ParamFixes
    setParams((previous) => applyParamFixes(previous, pending), {
      replace: true,
    })
  }, [fixesKey, setParams])

  const update = useCallback(
    (patch: Partial<CollectionQuery>) => {
      if (patch.sort !== undefined) rememberSort(patch.sort)
      if (patch.view !== undefined) rememberView(patch.view)
      if (patch.group !== undefined) rememberGroup(patch.group)
      if (patch.factionOrder !== undefined)
        rememberFactionOrder(patch.factionOrder)
      if (patch.quick !== undefined) rememberQuick(patch.quick ?? "")
      setParams(
        (previous) => {
          for (const key of Object.keys(patch) as (keyof CollectionQuery)[]) {
            if (key === "quick") continue
            const value = serialize(key, patch[key] as never)
            if (value === null) previous.delete(PARAM[key])
            else previous.set(PARAM[key], value)
          }
          return previous
        },
        { replace: true }
      )
    },
    [
      rememberSort,
      rememberView,
      rememberGroup,
      rememberFactionOrder,
      rememberQuick,
      setParams,
    ]
  )

  const clear = useCallback(() => update(CLEARED_FILTERS), [update])

  return { query, update, clear }
}
