import { compareCodeUnits } from "@/shared/lib"

/**
 * Other units of the same faction for a unit page's "More {faction} characters" links, so every
 * unit page links to its faction mates (for players browsing and for crawlers). Sorted by the
 * shown name and capped, so the list stays short on large factions.
 */
export function relatedUnits<T extends { id: string; faction: string }>(
  units: readonly T[],
  unit: { id: string; faction: string },
  nameOf: (unit: T) => string,
  limit = 12
): { unit: T; name: string }[] {
  return units
    .filter(
      (candidate) =>
        candidate.faction === unit.faction && candidate.id !== unit.id
    )
    .map((candidate) => ({ unit: candidate, name: nameOf(candidate) }))
    .toSorted((a, b) => compareCodeUnits(a.name, b.name))
    .slice(0, limit)
}
