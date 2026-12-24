import type { StoredLinkWarMap } from "@/entities/guild-war/war"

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

/** The board the game set for a zone in this war, from the war map; null when unknown. */
export function warBoardId(
  stored: StoredLinkWarMap | null,
  war: GuildWar | null,
  zoneId: string | null
): string | null {
  if (!zoneId) return null
  return (
    linkMapOf(stored, war)?.map.boards.find(
      (board) => board.zoneType === zoneId
    )?.boardId ?? null
  )
}
