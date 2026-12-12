import { factionIcon } from "@workspace/game-catalog"
import type { GameIcon } from "@workspace/game-catalog"

import { matchTier } from "./match-tier"

/** The kinds of game entity navigation search finds, in the order their groups are listed. */
const ENTITY_KINDS = [
  "factions",
  "characters",
  "mows",
  "npcs",
  "raidBosses",
  "campaigns",
  "legendaryEvents",
  "items",
  "upgrades",
] as const

export type EntityKind = (typeof ENTITY_KINDS)[number]

/** One game entity navigation search can open: a faction, unit, NPC, raid boss, campaign,
 *  Legendary Event, item or upgrade material. */
export interface SearchEntity {
  kind: EntityKind
  id: string
  /** The localized display name. */
  name: string
  /** Other names players use for it (nicknames, old names), matched like keywords. */
  searchNames: readonly string[]
  /** The entity's page. */
  to: string
  /** A portrait URL, or an item or upgrade drawn as the game does (art, background, frame). */
  iconSrc?: GameIcon
  /** The faction a character, Machine of War or NPC fights for; a faction's own id. */
  factionId?: string
  /** A short line shown on the highlighted row (a faction's unit counts). */
  description?: string
}

/** At most this many entities are listed per kind. */
const ENTITIES_PER_KIND = 5

/** Entities match only from this many characters, so one letter doesn't list every unit. */
const ENTITY_QUERY_MIN_LENGTH = 2

/** A faction's units join the results only from this many characters ("or" lists no Orks). */
const FACTION_MEMBERS_QUERY_MIN_LENGTH = 3

/** The worst `matchTier` a faction can match by and still bring its units: a word start, not a
 *  substring (6), so "ion" lists no Black Legion units. */
const FACTION_MEMBERS_MAX_TIER = 5

/** A unit matched only through its faction ranks after every match by its own names. */
const FACTION_MEMBER_TIER = 7

interface RankedEntity {
  entity: SearchEntity
  tier: number
  /** Matched only because the query names its faction. */
  viaFaction: boolean
}

export interface RankedEntities {
  kind: EntityKind
  entries: RankedEntity[]
}

/** The factions whose units a query brings, and the one it names best (when only one ties). */
function matchedFactions(
  factions: readonly { entity: SearchEntity; tier: number }[],
  query: string
): { ids: Set<string>; featured: string | undefined } {
  if (query.length < FACTION_MEMBERS_QUERY_MIN_LENGTH)
    return { ids: new Set(), featured: undefined }
  const strong = factions.filter(({ tier }) => tier <= FACTION_MEMBERS_MAX_TIER)
  const bestTier = Math.min(...strong.map(({ tier }) => tier))
  const best = strong.filter(({ tier }) => tier === bestTier)
  return {
    ids: new Set(strong.map(({ entity }) => entity.id)),
    featured: best.length === 1 ? best[0]?.entity.id : undefined,
  }
}

/**
 * The entities matching a normalized query, by kind: each kind's best matches first (equal
 * matches by name), at most `ENTITIES_PER_KIND`, kinds with no match left out. Uses the page ranking
 * (`matchTier`) with the name as the label and the other names as keywords.
 *
 * A query naming a faction (from three characters) also finds that faction's characters, Machines
 * of War and NPCs, after the matches by name. When it names one faction best ("black legion", not
 * "black"), every unit of that faction is listed, past the per-kind limit.
 */
export function rankEntities(
  entities: readonly SearchEntity[],
  query: string
): RankedEntities[] {
  if (query.length < ENTITY_QUERY_MIN_LENGTH) return []
  const tierOf = (entity: SearchEntity) =>
    matchTier(query, {
      label: entity.name,
      description: "",
      keywords: entity.searchNames,
      context: [],
    })
  const factions = matchedFactions(
    entities.flatMap((entity) => {
      if (entity.kind !== "factions") return []
      const tier = tierOf(entity)
      return tier === undefined ? [] : [{ entity, tier }]
    }),
    query
  )

  return ENTITY_KINDS.flatMap((kind): RankedEntities[] => {
    const ranked = entities
      .filter((entity) => entity.kind === kind)
      .flatMap((entity): RankedEntity[] => {
        const tier = tierOf(entity)
        if (tier !== undefined) return [{ entity, tier, viaFaction: false }]
        if (
          kind !== "factions" &&
          entity.factionId !== undefined &&
          factions.ids.has(entity.factionId)
        )
          return [{ entity, tier: FACTION_MEMBER_TIER, viaFaction: true }]
        return []
      })
      .toSorted((a, b) =>
        a.tier === b.tier
          ? a.entity.name.localeCompare(b.entity.name)
          : a.tier - b.tier
      )
    const entries =
      factions.featured === undefined
        ? ranked.slice(0, ENTITIES_PER_KIND)
        : [
            ...ranked
              .filter(({ viaFaction }) => !viaFaction)
              .slice(0, ENTITIES_PER_KIND),
            ...ranked.filter(
              ({ entity, viaFaction }) =>
                viaFaction && entity.factionId === factions.featured
            ),
          ]
    return entries.length > 0 ? [{ kind, entries }] : []
  })
}

/** Where a faction result opens: Library › Characters filtered to the faction. */
export const factionPath = (factionId: string): string =>
  `/library/characters?${new URLSearchParams({ faction: factionId }).toString()}`

/** A list page searched for `name`. */
const listSearchPath = (path: string, name: string) =>
  `${path}?${new URLSearchParams({ q: name }).toString()}`

/** Where an item result opens: My game › Items › Pieces when signed in (it lists every item, owned
 *  or not), else Library › Items; either searched for the item's name. */
export const itemSearchPath = (name: string, signedIn: boolean): string =>
  listSearchPath(signedIn ? "/my-game/items/pieces" : "/library/items", name)

/** Where an upgrade material result opens: My game › Inventory › Upgrades searched for its name
 *  when the player has an inventory (signed in), else its details on Library › Upgrades. */
export const upgradeSearchPath = (
  name: string,
  id: string,
  withInventory: boolean
): string =>
  withInventory
    ? listSearchPath("/my-game/inventory/upgrades", name)
    : `/library/upgrades?${new URLSearchParams({ material: id }).toString()}`

/** A unit (character or Machine of War) can be the target of a new goal. */
export function isGoalUnit(entity: SearchEntity): boolean {
  return entity.kind === "characters" || entity.kind === "mows"
}

/** The unit whose Library page `pathname` is, if any. */
export function unitOfPath(
  entities: readonly SearchEntity[],
  pathname: string
): SearchEntity | undefined {
  return entities.find((entity) => isGoalUnit(entity) && entity.to === pathname)
}

/** Unit counts per faction, by the kinds a faction row counts. */
type FactionUnitKind = "characters" | "mows" | "npcs"
type FactionCounts = Record<FactionUnitKind, number>

/**
 * One row per faction a character, Machine of War or NPC fights for, named by the game's text and
 * also found by its id's words ("Sisterhood" for Adepta Sororitas, "Tau" for T'au Empire). The
 * catch-all for objects, which has no emblem, is left out.
 */
export function factionEntities(
  units: readonly SearchEntity[],
  factionName: (id: string, fallback: string) => string,
  countLabel: (kind: FactionUnitKind, count: number) => string
): SearchEntity[] {
  const counts = new Map<string, FactionCounts>()
  for (const unit of units) {
    if (
      unit.factionId === undefined ||
      (unit.kind !== "characters" &&
        unit.kind !== "mows" &&
        unit.kind !== "npcs")
    )
      continue
    const count = counts.get(unit.factionId) ?? {
      characters: 0,
      mows: 0,
      npcs: 0,
    }
    count[unit.kind] += 1
    counts.set(unit.factionId, count)
  }
  return [...counts].flatMap(([id, count]): SearchEntity[] => {
    const iconSrc = factionIcon(id)
    if (iconSrc === undefined) return []
    const idWords = id.replaceAll(/(?<=[a-z])(?=[A-Z])/g, " ")
    return [
      {
        kind: "factions",
        id,
        name: factionName(id, idWords),
        searchNames: idWords === id ? [id] : [idWords, id],
        to: factionPath(id),
        iconSrc,
        factionId: id,
        description: (["characters", "mows", "npcs"] as const)
          .filter((kind) => count[kind] > 0)
          .map((kind) => countLabel(kind, count[kind]))
          .join(" · "),
      },
    ]
  })
}
