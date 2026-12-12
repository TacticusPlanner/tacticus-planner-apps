import { rarityOrder, rarityRank } from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"

import {
  firstDifference,
  readList,
  readOneOf,
  writeUrlQuery,
} from "@/shared/lib"

/** The game's three upgrade stats, as the catalog names them, in the game's order. */
export const LIBRARY_UPGRADE_STATS = ["Health", "Damage", "Armour"] as const
type LibraryUpgradeStat = (typeof LIBRARY_UPGRADE_STATS)[number]

export const LIBRARY_UPGRADE_KINDS = ["all", "basic", "crafted"] as const
type LibraryUpgradeKind = (typeof LIBRARY_UPGRADE_KINDS)[number]

export const LIBRARY_UPGRADE_GROUPS = ["none", "rarity", "stat"] as const
export type LibraryUpgradeGroup = (typeof LIBRARY_UPGRADE_GROUPS)[number]

/** What the Upgrades list reads of a catalog upgrade. */
export interface LibraryUpgrade {
  id: string
  label: string
  rarity: Rarity
  stat: string
  crafted: boolean
}

/** The Upgrades list's search, filters, grouping and open material, carried in the URL. */
export type LibraryUpgradesQuery = {
  q: string
  rarity: Rarity[]
  stat: LibraryUpgradeStat[]
  kind: LibraryUpgradeKind
  group: LibraryUpgradeGroup
  /** The material whose details are open; "" when none. */
  material: string
}

export const DEFAULT_LIBRARY_UPGRADES_QUERY: LibraryUpgradesQuery = {
  q: "",
  rarity: [],
  stat: [],
  kind: "all",
  group: "rarity",
  material: "",
}

export const CLEARED_LIBRARY_UPGRADE_FILTERS: Partial<LibraryUpgradesQuery> = {
  q: "",
  rarity: [],
  stat: [],
  kind: "all",
}

export function readLibraryUpgradesQuery(
  params: URLSearchParams
): LibraryUpgradesQuery {
  return {
    q: params.get("q") ?? "",
    rarity: readList(params, "rarity").filter((value): value is Rarity =>
      (rarityOrder as readonly string[]).includes(value)
    ),
    stat: readList(params, "stat").filter(
      (value): value is LibraryUpgradeStat =>
        (LIBRARY_UPGRADE_STATS as readonly string[]).includes(value)
    ),
    kind: readOneOf(params.get("kind"), LIBRARY_UPGRADE_KINDS, "all"),
    group: readOneOf(params.get("group"), LIBRARY_UPGRADE_GROUPS, "rarity"),
    material: params.get("material") ?? "",
  }
}

export const writeLibraryUpgradesQuery = (
  params: URLSearchParams,
  patch: Partial<LibraryUpgradesQuery>
): URLSearchParams =>
  writeUrlQuery(params, patch, DEFAULT_LIBRARY_UPGRADES_QUERY)

/** How many of the Filters panel's fields are set (the search is counted apart). */
export const activeLibraryUpgradeFilterCount = (query: LibraryUpgradesQuery) =>
  [query.rarity.length > 0, query.stat.length > 0, query.kind !== "all"].filter(
    Boolean
  ).length

export const libraryUpgradesQueryNarrows = (query: LibraryUpgradesQuery) =>
  query.q.trim() !== "" || activeLibraryUpgradeFilterCount(query) > 0

/** The game's placeholder materials ("Coming soon"), never listed. */
const PLACEHOLDER_LABEL = "Coming soon"

const statRank = (stat: string) => {
  const index = (LIBRARY_UPGRADE_STATS as readonly string[]).indexOf(stat)
  return index === -1 ? LIBRARY_UPGRADE_STATS.length : index
}

/**
 * The materials the query keeps, highest rarity first, then stat (Health, Damage, Armour), basic
 * before crafted, then name: the order of the Inventory's Upgrades grid.
 */
export function filterLibraryUpgrades<Upgrade extends LibraryUpgrade>(
  upgrades: readonly Upgrade[],
  query: LibraryUpgradesQuery,
  nameOf: (upgrade: Upgrade) => string,
  locale: string
): Upgrade[] {
  const search = query.q.trim().toLocaleLowerCase(locale)
  return upgrades
    .filter(
      (upgrade) =>
        upgrade.label !== PLACEHOLDER_LABEL &&
        (search === "" ||
          nameOf(upgrade).toLocaleLowerCase(locale).includes(search)) &&
        (query.rarity.length === 0 || query.rarity.includes(upgrade.rarity)) &&
        (query.stat.length === 0 ||
          (query.stat as readonly string[]).includes(upgrade.stat)) &&
        (query.kind === "all" || (query.kind === "crafted") === upgrade.crafted)
    )
    .toSorted((a, b) =>
      firstDifference(
        rarityRank(b.rarity) - rarityRank(a.rarity),
        statRank(a.stat) - statRank(b.stat),
        Number(a.crafted) - Number(b.crafted),
        nameOf(a).localeCompare(nameOf(b), locale)
      )
    )
}

/** Materials split by Group by, keeping their order: rarities highest first, stats in the game's
 *  order; one group for None. Empty groups are left out. */
export function groupLibraryUpgrades<Upgrade extends LibraryUpgrade>(
  upgrades: readonly Upgrade[],
  group: LibraryUpgradeGroup
): { key: string; upgrades: Upgrade[] }[] {
  if (group === "none")
    return upgrades.length > 0 ? [{ key: "all", upgrades: [...upgrades] }] : []
  const keys =
    group === "rarity"
      ? rarityOrder.toReversed()
      : [...LIBRARY_UPGRADE_STATS, ...new Set(upgrades.map((u) => u.stat))]
  return [...new Set<string>(keys)]
    .map((key) => ({
      key,
      upgrades: upgrades.filter((upgrade) =>
        group === "rarity" ? upgrade.rarity === key : upgrade.stat === key
      ),
    }))
    .filter((entry) => entry.upgrades.length > 0)
}
