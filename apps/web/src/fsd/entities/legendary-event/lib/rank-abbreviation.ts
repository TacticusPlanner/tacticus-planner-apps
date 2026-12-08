import type { Rank } from "@workspace/game-domain"

/** The players' short form of each rank metal: "St" for Stone so it doesn't read as Silver. */
const METAL_SHORT: Record<string, string> = {
  Stone: "St",
  Iron: "I",
  Bronze: "B",
  Silver: "S",
  Gold: "G",
  Diamond: "D",
  Adamantine: "A",
}

/** A rank the way players write it ("D2", "St1", "A3"); the same in every language, like the
 *  game's own shorthand. */
export function rankAbbreviation(rank: Rank): string {
  const match = /^([A-Z]+)(\d)$/i.exec(rank)
  if (!match) return rank
  const [, metal = "", level = ""] = match
  return `${METAL_SHORT[metal] ?? metal}${level}`
}
