import type { Rarity } from "@workspace/game-domain"
import { rarityOrder } from "@workspace/game-domain"

import {
  ITEM_SLOT_TYPES,
  compareItemRarityGroups,
  itemRarityGroup,
  itemSlotRank,
} from "@/shared/equipment"
import { readFlag, readList, readOneOf, writeUrlQuery } from "@/shared/lib"

import type { CatalogItem } from "./owned-items"
import { itemFactions } from "./pieces-query"
import type { PiecesCharacterIndex } from "./pieces-query"
import { compareStacks } from "./reclaim"
import type { ReclaimStack } from "./reclaim"

export const RECLAIM_GROUPS = ["none", "slot", "rarity"] as const
export type ReclaimGroup = (typeof RECLAIM_GROUPS)[number]

/** The Reclaim tab's search, chips, Filters and Group by, carried in the URL. */
export type ReclaimQuery = {
  q: string
  /** Only stacks with copies safe to reclaim (on by default). */
  safe: boolean
  /** Only copies above level 1. */
  upgraded: boolean
  rarity: Rarity[]
  slot: string[]
  /** Factions that can wear the item. */
  faction: string[]
  group: ReclaimGroup
}

export const DEFAULT_RECLAIM_QUERY: ReclaimQuery = {
  q: "",
  safe: true,
  upgraded: false,
  rarity: [],
  slot: [],
  faction: [],
  group: "slot",
}

/** The Filters panel's fields, cleared (the search and chips stay). */
export const CLEARED_RECLAIM_PANEL: Partial<ReclaimQuery> = {
  rarity: [],
  slot: [],
  faction: [],
}

export const readReclaimQuery = (params: URLSearchParams): ReclaimQuery => ({
  q: params.get("q") ?? "",
  safe: readFlag(params, "safe", true),
  upgraded: readFlag(params, "upgraded"),
  rarity: readList(params, "rarity").filter((value): value is Rarity =>
    (rarityOrder as readonly string[]).includes(value)
  ),
  slot: readList(params, "slot").filter((value) =>
    (ITEM_SLOT_TYPES as readonly string[]).includes(value)
  ),
  faction: readList(params, "faction"),
  group: readOneOf(params.get("group"), RECLAIM_GROUPS, "slot"),
})

export const writeReclaimQuery = (
  params: URLSearchParams,
  patch: Partial<ReclaimQuery>
): URLSearchParams => writeUrlQuery(params, patch, DEFAULT_RECLAIM_QUERY)

/** How many of the Filters panel's fields have a value. */
export const activeReclaimFilterCount = (query: ReclaimQuery): number =>
  [query.rarity, query.slot, query.faction].filter(
    (values) => values.length > 0
  ).length

/** The stacks the query keeps, in slot, rarity, name and level order; `nameOf` is the item's
 *  displayed name, which the search matches and the order uses. `characters` names the factions a
 *  relic's characters belong to, for the Faction filter. */
export function filterReclaimStacks<Item extends CatalogItem>(
  stacks: readonly ReclaimStack<Item>[],
  query: ReclaimQuery,
  {
    nameOf,
    locale,
    characters = new Map(),
  }: {
    nameOf: (item: Item) => string
    locale: string
    characters?: PiecesCharacterIndex
  }
): ReclaimStack<Item>[] {
  const search = query.q.trim().toLocaleLowerCase(locale)
  return stacks
    .filter(
      (stack) =>
        (!query.safe || stack.safe > 0) &&
        (!query.upgraded || stack.level > 1) &&
        (query.rarity.length === 0 ||
          query.rarity.includes(stack.item.rarity)) &&
        (query.slot.length === 0 || query.slot.includes(stack.item.type)) &&
        (query.faction.length === 0 ||
          itemFactions(stack.item, characters).some((faction) =>
            query.faction.includes(faction)
          )) &&
        (search === "" ||
          nameOf(stack.item).toLocaleLowerCase(locale).includes(search))
    )
    .toSorted(compareStacks(nameOf, locale))
}

/** Stacks in groups by slot type (slot order) or rarity (relics first, then highest), keeping their
 *  order inside a group, or one group. */
export function groupReclaimStacks<Item extends CatalogItem>(
  stacks: readonly ReclaimStack<Item>[],
  group: ReclaimGroup = "slot"
): { key: string; stacks: ReclaimStack<Item>[] }[] {
  if (group === "none")
    return stacks.length > 0 ? [{ key: "all", stacks: [...stacks] }] : []
  const groups = new Map<string, ReclaimStack<Item>[]>()
  for (const stack of stacks) {
    const key = group === "slot" ? stack.item.type : itemRarityGroup(stack.item)
    groups.set(key, [...(groups.get(key) ?? []), stack])
  }
  return [...groups]
    .map(([key, entries]) => ({ key, stacks: entries }))
    .toSorted((a, b) =>
      group === "slot"
        ? itemSlotRank(a.key) - itemSlotRank(b.key)
        : compareItemRarityGroups(a.key, b.key)
    )
}
