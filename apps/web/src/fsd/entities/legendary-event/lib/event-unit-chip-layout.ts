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
 * - `card`: a team card member, five to a row (feedback Dec 9): the portrait with 24px rarity and
 *   rank badges (REQ-303: D1/D2/D3 must read apart), on its corners of a 64px portrait in a cell of
 *   6rem or more, else in a row under a 40px one; then the name and the ability levels, centred,
 *   on the rank colour.
 * - `pick`: a row of the team editor's unit list (feedback Dec 10): the board's tile with a
 *   `portrait-sm` (40px) portrait, filling the row.
 */
export type EventUnitChipLayout =
  | { kind: "row" }
  | { kind: "stack" }
  | { kind: "tile" }
  | { kind: "card" }
  | { kind: "pick" }

/**
 * The layout for a place:
 * - the Event board's unit table (chips filling a column) shows tiles;
 * - chips sizing to their content (token cards) are always a row, as they grow to fit
 *   the name, up to their 10rem cap;
 * - a chip without its name (the team picker, whose tile names the unit) stacks;
 * - a team card's members are cards, with or without the name;
 * - the team editor's unit rows are picks.
 */
export function eventUnitChipLayout({
  fill,
  showName,
  card = false,
  pick = false,
}: {
  fill: boolean
  showName: boolean
  card?: boolean
  pick?: boolean
}): EventUnitChipLayout {
  if (card) return { kind: "card" }
  if (pick) return { kind: "pick" }
  if (!showName) return { kind: "stack" }
  return fill ? { kind: "tile" } : { kind: "row" }
}
