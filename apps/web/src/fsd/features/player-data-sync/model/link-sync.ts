import {
  LINK_CONTRACT_VERSION,
  linkSectionNames,
} from "@workspace/link-extractor"
import type { LinkExtraction, LinkSectionName } from "@workspace/link-extractor"

import type {
  LinkSyncRequest,
  LinkSyncResponse,
} from "@/entities/player-data-override"

export type LinkSyncSource = "link" | "upload"

/** What a sync did with one section of the file, for the summary. */
export type LinkSectionOutcome = {
  section: LinkSectionName
  kind:
    "updated" | "unchanged" | "olderThanLastSync" | "formatChanged" | "absent"
  written: number
  skipped: number
}

/** The request for a parsed file. The Guild War section goes only with the season the app read
 *  for it from the catalog (`guildWarSeasonId`); without one it is left out. */
export function buildLinkSyncRequest(
  extraction: LinkExtraction,
  meta: {
    source: LinkSyncSource
    linkVersion: string | null
    fileWrittenAt: string
    guildWarSeasonId?: string | null
  }
): LinkSyncRequest {
  const { guildWar, ...sections } = extraction.sections
  return {
    contractVersion: LINK_CONTRACT_VERSION,
    source: meta.source,
    linkVersion: meta.linkVersion,
    fileWrittenAt: meta.fileWrittenAt,
    sections: {
      ...sections,
      guildWar:
        guildWar && meta.guildWarSeasonId
          ? { ...guildWar, seasonId: meta.guildWarSeasonId }
          : null,
    },
  }
}

/** Whether there is anything to send: a file with only absent or changed sections writes nothing. */
export function hasSectionsToSend(extraction: LinkExtraction): boolean {
  return linkSectionNames.some((name) => extraction.sections[name] !== null)
}

const apiStatuses = ["updated", "unchanged", "olderThanLastSync"] as const

/** One line per section: the API's result for those sent, the extractor's status for the rest. */
export function summarizeLinkSync(
  extraction: LinkExtraction,
  response: LinkSyncResponse | null
): LinkSectionOutcome[] {
  return linkSectionNames.map((section) => {
    const result = response?.sections[section]
    const status = extraction.status[section]
    if (result) {
      const kind =
        apiStatuses.find((candidate) => candidate === result.status) ??
        "updated"
      return {
        section,
        kind,
        written: result.written,
        skipped: result.skipped,
      }
    }
    return {
      section,
      kind: status === "formatChanged" ? "formatChanged" : "absent",
      written: 0,
      skipped: 0,
    }
  })
}

/** True when the file's in-game name differs from the name the planner synced from the Tacticus
 *  API; unknown on either side is not a mismatch. */
export function isOtherAccount(
  filePlayerName: string | null,
  syncedPlayerName: string | null
): boolean {
  if (!filePlayerName || !syncedPlayerName) return false
  return (
    filePlayerName.trim().toLocaleLowerCase() !==
    syncedPlayerName.trim().toLocaleLowerCase()
  )
}

/** The file with only its Guild War section. Auto's quiet sync sends nothing else: the API compares
 *  a file only with the last synced one, so an older file would put back Incursion, campaign or
 *  Onslaught progress entered by hand since. */
export function onlyGuildWar(extraction: LinkExtraction): LinkExtraction {
  return {
    ...extraction,
    sections: {
      incursion: null,
      campaigns: null,
      onslaught: null,
      guildWar: extraction.sections.guildWar,
    },
  }
}

/** What a sync did with the war. `noLiveWar`: the file has no live war. `warUnreadable`: it has
 *  one, but its format changed or no season was found for it, so the war was not written. */
export type GuildWarSyncResult = "synced" | "noLiveWar" | "warUnreadable"

export function guildWarSyncResult(
  extraction: LinkExtraction,
  outcomes: readonly LinkSectionOutcome[]
): GuildWarSyncResult {
  if (extraction.status.guildWar === "absent") return "noLiveWar"
  const kind = outcomes.find((outcome) => outcome.section === "guildWar")?.kind
  return kind === "updated" ||
    kind === "unchanged" ||
    kind === "olderThanLastSync"
    ? "synced"
    : "warUnreadable"
}
