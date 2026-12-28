import type { StoredLinkWarMap } from "@/entities/guild-war/war"

import { zoneKindId } from "../lib/season"
import type { GuildWarSeason } from "../lib/season"
import type { GridCell } from "../lib/battlefield"
import type { GuildWar } from "./types"

/** The war map kept on this device, when it is of `war` (the last synced file showed this war). */
export function linkMapOf(
  stored: StoredLinkWarMap | null,
  war: GuildWar | null
): StoredLinkWarMap | null {
  return stored && war?.sync && stored.map.gameWarId === war.sync.gameWarId
    ? stored
    : null
}

/**
 * The board the game set for the attacked zone in this war, from the war map; null when unknown.
 * The form's zone is a kind (`zoneKindId`), but the game sets a board per copy (Trenches 1 to 3
 * each have their own), so the board comes from the zone at the attacked cell. Without a cell (or
 * with one the map can't place in this kind) a board is given only when every copy of the kind has
 * the same one.
 */
export function warBoardId(
  stored: StoredLinkWarMap | null,
  war: GuildWar | null,
  season: GuildWarSeason | undefined,
  zoneId: string | null,
  cell: GridCell | null
): string | null {
  const map = linkMapOf(stored, war)?.map
  if (!map || !zoneId) return null
  const kind = zoneKindId(season, zoneId)
  const ofKind = (zoneType: string | null) =>
    zoneType !== null && zoneKindId(season, zoneType) === kind
  const boardOf = (zoneType: string) =>
    map.boards.find((board) => board.zoneType === zoneType)?.boardId ?? null
  const atCell = cell
    ? map.enemy.zones.find(
        (zone) => zone.row === cell.row && zone.column === cell.column
      )
    : undefined
  if (atCell?.zoneType && ofKind(atCell.zoneType)) {
    return atCell.boardId ?? boardOf(atCell.zoneType)
  }
  const boards = new Set(
    map.boards
      .filter((board) => ofKind(board.zoneType))
      .map((board) => board.boardId)
  )
  const [only] = boards
  return boards.size === 1 && only ? only : null
}
