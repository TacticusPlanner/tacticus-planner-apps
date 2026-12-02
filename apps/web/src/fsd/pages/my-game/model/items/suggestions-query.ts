import type { Rarity } from "@workspace/game-domain"
import { rarityOrder } from "@workspace/game-domain"

import { ITEM_SLOT_TYPES } from "@/shared/equipment"
import {
  firstDifference,
  readFlag,
  readList,
  writeUrlQuery,
} from "@/shared/lib"

import type { CharacterSuggestions, Suggestion } from "./suggestions"

/** The Suggestions tab's search and filters, carried in the URL. */
export type SuggestionsQuery = {
  /** Matches a character's name. */
  q: string
  faction: string[]
  /** The suggested item's slot. */
  slot: string[]
  /** The suggested item's rarity. */
  rarity: Rarity[]
  /** Only suggestions for an empty slot. */
  empty: boolean
  /** Hides slots that aren't open yet (on by default). */
  unlocked: boolean
}

export const DEFAULT_SUGGESTIONS_QUERY: SuggestionsQuery = {
  q: "",
  faction: [],
  slot: [],
  rarity: [],
  empty: false,
  unlocked: true,
}

/** The Filters panel's fields, cleared (the search stays). */
export const CLEARED_SUGGESTIONS_PANEL: Partial<SuggestionsQuery> = {
  faction: [],
  slot: [],
  rarity: [],
  empty: false,
  unlocked: true,
}

export function readSuggestionsQuery(
  params: URLSearchParams
): SuggestionsQuery {
  return {
    q: params.get("q") ?? "",
    faction: readList(params, "faction"),
    slot: readList(params, "slot").filter((value) =>
      (ITEM_SLOT_TYPES as readonly string[]).includes(value)
    ),
    rarity: readList(params, "rarity").filter((value): value is Rarity =>
      (rarityOrder as readonly string[]).includes(value)
    ),
    empty: readFlag(params, "empty"),
    unlocked: readFlag(params, "unlocked", true),
  }
}

export const writeSuggestionsQuery = (
  params: URLSearchParams,
  patch: Partial<SuggestionsQuery>
): URLSearchParams => writeUrlQuery(params, patch, DEFAULT_SUGGESTIONS_QUERY)

/** How many of the Filters panel's fields differ from their defaults. */
export const activeSuggestionsFilterCount = (query: SuggestionsQuery): number =>
  [
    query.faction.length > 0,
    query.slot.length > 0,
    query.rarity.length > 0,
    query.empty,
    !query.unlocked,
  ].filter(Boolean).length

/** Whether the search or a filter narrows the list ("Show locked slots" only widens it). */
export const suggestionsQueryNarrows = (query: SuggestionsQuery): boolean =>
  query.q.trim() !== "" ||
  query.faction.length > 0 ||
  query.slot.length > 0 ||
  query.rarity.length > 0 ||
  query.empty

/**
 * The characters the query keeps, each with only the suggestions it shows (no slot that isn't open
 * yet unless "Show locked slots" is on; only the chosen slots, rarities of the suggested item, and
 * empty slots when asked), the ones gaining most first, then by name. `rarityOf` gives an item's
 * rarity, for the Rarity filter.
 */
export function visibleSuggestions(
  characters: readonly CharacterSuggestions[],
  query: SuggestionsQuery,
  {
    nameOf,
    locale,
    rarityOf = () => undefined,
  }: {
    nameOf: (id: string) => string
    locale: string
    rarityOf?: (itemId: string) => Rarity | undefined
  }
): CharacterSuggestions[] {
  const search = query.q.trim().toLocaleLowerCase(locale)
  const gain = (entry: CharacterSuggestions) =>
    entry.suggestions.reduce((sum, suggestion) => sum + suggestion.gain, 0)
  const shows = (suggestion: Suggestion) => {
    const rarity = rarityOf(suggestion.next.itemId)
    return (
      (!query.unlocked || !suggestion.locked) &&
      (!query.empty || suggestion.current === undefined) &&
      (query.slot.length === 0 || query.slot.includes(suggestion.slotType)) &&
      (query.rarity.length === 0 ||
        (rarity !== undefined && query.rarity.includes(rarity)))
    )
  }
  return characters
    .filter(
      (entry) =>
        (search === "" ||
          nameOf(entry.characterId)
            .toLocaleLowerCase(locale)
            .includes(search)) &&
        (query.faction.length === 0 || query.faction.includes(entry.faction))
    )
    .map((entry) => ({
      ...entry,
      suggestions: entry.suggestions.filter(shows),
    }))
    .filter((entry) => entry.suggestions.length > 0)
    .toSorted((a, b) =>
      firstDifference(
        gain(b) - gain(a),
        nameOf(a.characterId).localeCompare(nameOf(b.characterId), locale)
      )
    )
}
