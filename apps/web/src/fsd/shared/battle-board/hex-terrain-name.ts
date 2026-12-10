import { useTranslation } from "react-i18next"

import type { BattleBoardGrid, BoardCell } from "./board-geometry"
import { hexFacts } from "./hex-facts"

/** The terrain name of a board's hex, as the game's hex info titles it (empty off the grid). */
export function useHexTerrainName(): (
  board: BattleBoardGrid,
  cell: BoardCell
) => string {
  const { t } = useTranslation("terrain")
  return (board, cell) => {
    const facts = hexFacts(board, cell)
    return facts ? t(facts.terrain, { defaultValue: facts.terrain }) : ""
  }
}
