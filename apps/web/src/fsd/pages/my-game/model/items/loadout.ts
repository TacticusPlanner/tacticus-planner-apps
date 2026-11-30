/** One copy of an item at a level. */
export type ItemCopy = { itemId: string; level: number }

/** A character's items by slot position; undefined is an empty slot. */
export type Loadout = readonly (ItemCopy | undefined)[]

/** Expected crits per attack with a character's most-hit weapon. */
type CritOutlook = { hits: number; expected: number }

/** Scores what a character would wear, for Suggestions to pick the spare that helps most. */
export type LoadoutScorer = {
  /** The character's in-game power wearing `loadout`; null when unavailable. */
  power: (characterId: string, loadout: Loadout) => number | null
  /** Crits expected per attack wearing `loadout` (crits chain: a hit can only crit after the hit
   *  before it did); null when unavailable. */
  crits: (characterId: string, loadout: Loadout) => CritOutlook | null
}
