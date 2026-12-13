/** How many faction icons the Allowed factions chip shows before it says "+N". */
const ALLOWED_PREVIEW_COUNT = 3

export interface NamedFaction {
  faction: string
  name: string
}

/**
 * The allowed factions by name, and how many of them the chip shows: the first few, with the rest
 * counted (ui-style-guide: an icon list shows its first few and then "+N", with all of them in a
 * hint). Sorted by name unless `ordered`, which keeps the given order (most important first).
 */
export function allowedFactionsPreview(
  factions: ReadonlySet<string>,
  nameOf: (faction: string) => string,
  limit = ALLOWED_PREVIEW_COUNT,
  ordered = false
): { all: NamedFaction[]; shown: NamedFaction[]; more: number } {
  const named = [...factions].map((faction) => ({
    faction,
    name: nameOf(faction),
  }))
  const all = ordered
    ? named
    : named.toSorted((a, b) => a.name.localeCompare(b.name))
  // "+1" saves no room over the icon it stands for, so a list one over the limit shows whole.
  const shown = all.length <= limit + 1 ? all : all.slice(0, limit)
  return { all, shown, more: all.length - shown.length }
}
