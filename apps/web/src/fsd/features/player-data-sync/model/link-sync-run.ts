import type { QueryClient } from "@tanstack/react-query"
import { getDatasetRecords } from "@workspace/game-catalog/queries"
import { extractLinkSections, LinkFileError } from "@workspace/link-extractor"
import type { LinkExtraction } from "@workspace/link-extractor"

import { linkWarSeasonId } from "@/entities/guild-war/season"
import { guildWarsQueryKey, saveLinkWarMap } from "@/entities/guild-war/war"
import {
  playerDataOverrideKey,
  postLinkSync,
} from "@/entities/player-data-override"
import { reportError } from "@/shared/lib"

import {
  buildLinkSyncRequest,
  hasSectionsToSend,
  summarizeLinkSync,
} from "./link-sync"
import type { LinkSectionOutcome, LinkSyncSource } from "./link-sync"

// The steps of a sync that the Link dialog and Guild War's Auto mode share. React Compiler skips
// hooks with branches inside try/catch, so the try/catch blocks live out here.

export type LinkReadFile = {
  extraction: LinkExtraction
  source: LinkSyncSource
  linkVersion: string | null
  fileWrittenAt: string
}

/** The file's sections, or null when the text is not a game file. */
export async function parseGameFile(
  text: string
): Promise<LinkExtraction | null> {
  try {
    return await extractLinkSections(text)
  } catch (error) {
    if (!(error instanceof LinkFileError)) reportError(error)
    return null
  }
}

/** The season of the file's live war, read from the catalog; null without a war or a season. */
async function guildWarSeasonId(
  extraction: LinkExtraction
): Promise<string | null> {
  const map = extraction.guildWarMap
  if (!extraction.sections.guildWar || !map) return null
  try {
    const [seasons, calendar] = await Promise.all([
      getDatasetRecords("guild-war"),
      getDatasetRecords("events-calendar"),
    ])
    return (
      linkWarSeasonId(
        map.boards.map((board) => board.boardId),
        seasons,
        calendar,
        Date.parse(map.startsOn)
      ) ?? null
    )
  } catch (error) {
    reportError(error)
    return null
  }
}

/** Sends the file's sections (when any) and summarises the result; null when the upload failed. */
export async function sendGameFile(
  file: LinkReadFile
): Promise<LinkSectionOutcome[] | null> {
  try {
    const request = hasSectionsToSend(file.extraction)
      ? buildLinkSyncRequest(file.extraction, {
          ...file,
          guildWarSeasonId: await guildWarSeasonId(file.extraction),
        })
      : null
    const response = request ? await postLinkSync(request) : null
    return summarizeLinkSync(file.extraction, response)
  } catch (error) {
    reportError(error)
    return null
  }
}

/** After a sync went through: keeps the war map on this device and refreshes what it wrote (the
 *  overrides and sync state under one key, and the wars). */
export async function afterGameFileSent(
  file: LinkReadFile,
  queryClient: QueryClient
): Promise<void> {
  const map = file.extraction.guildWarMap
  if (map) saveLinkWarMap({ map, fileWrittenAt: file.fileWrittenAt })
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: playerDataOverrideKey }),
    queryClient.invalidateQueries({ queryKey: guildWarsQueryKey }),
  ])
}
