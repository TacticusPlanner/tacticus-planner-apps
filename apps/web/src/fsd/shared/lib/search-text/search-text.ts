/**
 * Loose form of a name or search text for "find this unit" filters: case-insensitive, with
 * diacritics stripped and punctuation/whitespace dropped, so "amm" finds "Âmmuk" and "zka" finds
 * "Z'Kar".
 */
export function normalizeSearchText(text: string, locale?: string): string {
  return text
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .toLocaleLowerCase(locale)
    .replaceAll(/[^\p{L}\p{N}]/gu, "")
}

/** Whether any of `names` contains `needle`, a query already put through {@link normalizeSearchText}. */
export function anyNameIncludes(
  names: readonly string[],
  needle: string,
  locale?: string
): boolean {
  return names.some((name) =>
    normalizeSearchText(name, locale).includes(needle)
  )
}

/** Whether `text` contains `query` under {@link normalizeSearchText}; a blank query matches. */
export function matchesSearch(
  text: string,
  query: string,
  locale?: string
): boolean {
  const needle = normalizeSearchText(query, locale)
  return !needle || normalizeSearchText(text, locale).includes(needle)
}

/**
 * Whether `needle` (already normalized) starts one of `text`'s words, read on to the end: "black"
 * and "legion" find "Black Legion", "bloodang" finds "Blood Angels", but "dan" doesn't (it is only
 * inside "bloodangels").
 */
function startsAWord(
  text: string,
  needle: string,
  locale?: string
): boolean {
  const words = text.split(/\s+/)
  return words.some((_, index) =>
    normalizeSearchText(words.slice(index).join(""), locale).startsWith(needle)
  )
}

/**
 * The one way the app finds a Character or MoW (goal creation, team pickers, lists, tables): its
 * names (shown, short, full; see `useUnitSearchNames`) contain the search, or its faction's name
 * starts with it, so "Black" lists the Black Legion. `needle` is already normalized; blank matches.
 */
export function matchesUnitSearch(
  unit: { names: readonly string[]; factionName?: string },
  needle: string,
  locale?: string
): boolean {
  return (
    !needle ||
    anyNameIncludes(unit.names, needle, locale) ||
    (unit.factionName !== undefined &&
      startsAWord(unit.factionName, needle, locale))
  )
}
