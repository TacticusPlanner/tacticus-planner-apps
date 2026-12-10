/** How the shown lanes share rows, by the width of the nearest `@container/board` (the Teams
 *  board and the Selected teams section below it use the same, so their lanes line up). */
export const LANE_GRID: Record<number, string> = {
  1: "",
  // By the board's own width, not the screen's: a lane needs its five 8rem objective columns
  // (about 41rem with its padding) before it shares a row, so no column is clipped (LE audit 2,
  // T1) and every tile keeps room for its name (feedback Dec 9).
  2: "@[84rem]/board:grid-cols-2",
  3: "@[84rem]/board:grid-cols-2 @[127rem]/board:grid-cols-3",
}

/** In the two-column layout of three lanes, the last lane spans both columns rather than sitting
 *  beside a lane-high gap (LE audit 3, T7). */
export const LAST_OF_THREE =
  "@[84rem]/board:col-span-2 @[127rem]/board:col-span-1"
