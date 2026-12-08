import { BATTLE_BOARD_IDS } from "../battle-board-ids"
import { curatedAssetUrl } from "./asset-path"

/**
 * The game's art of a battle board (any mode: campaigns, Legendary Events, quest events, Incursions,
 * guild raids, Guild War) at 360 px, for a picker tile; `undefined` for a board with no shipped art,
 * so the caller draws its grid or a placeholder instead of requesting a file that would 404.
 */
export function battleBoardImage(boardId: string): string | undefined {
  return BATTLE_BOARD_IDS.has(boardId)
    ? curatedAssetUrl(`boards/${boardId}.webp`)
    : undefined
}

/** A battle board's art at 1080 px, for a drawn board; `undefined` as `battleBoardImage`. */
export function battleBoardImageLarge(boardId: string): string | undefined {
  return BATTLE_BOARD_IDS.has(boardId)
    ? curatedAssetUrl(`boards_large/${boardId}.webp`)
    : undefined
}
