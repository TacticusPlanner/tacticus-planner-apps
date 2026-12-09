/**
 * How a unit chip lays out its name. One rule per place, the same for every chip in it, so a column
 * or a team never mixes the two:
 * - `row` (design N1): one ~41px row, the name beside the portrait and rank with the ability levels
 *   under it.
 * - `stack` (design N4): the name on its own line across the top, then portrait, rank and levels.
 * - `tile`: a chip filling a board column is a V1-style tile (feedback Dec 9): a square-edged row on
 *   the rank colour, a smaller (32px) portrait with its rarity badge, a bigger (24px) rank icon,
 *   then the name with the ability levels under it. The board's columns are at least 8rem wide so
 *   the name keeps ~7 characters; the full name is in the details. The classes in
 *   `event-unit-chip.tsx` spell it out, as Tailwind needs.
 */
export type EventUnitChipLayout =
  { kind: "row" } | { kind: "stack" } | { kind: "tile" }

/**
 * The layout for a place:
 * - the Event board's unit table (chips filling a column) shows tiles;
 * - chips sizing to their content (team cards, token cards) are always a row, as they grow to fit
 *   the name, up to their 10rem cap;
 * - a chip without its name (the team picker, whose tile names the unit) stacks.
 */
export function eventUnitChipLayout({
  fill,
  showName,
}: {
  fill: boolean
  showName: boolean
}): EventUnitChipLayout {
  if (!showName) return { kind: "stack" }
  return fill ? { kind: "tile" } : { kind: "row" }
}
