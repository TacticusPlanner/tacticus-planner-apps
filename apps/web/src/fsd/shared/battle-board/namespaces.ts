/** The translation namespaces a battle board's copy comes from. A page that opens a board in a
 *  nested dialog loads them up front: loading them on open suspends the dialog under it, which then
 *  takes the pointer back from the board's dialog. */
export const BATTLE_BOARD_NAMESPACES = [
  "battleBoard",
  "terrain",
  "terrainDescriptions",
] as const
