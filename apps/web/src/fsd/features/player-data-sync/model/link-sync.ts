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

export function buildLinkSyncRequest(
  extraction: LinkExtraction,
  meta: {
    source: LinkSyncSource
    linkVersion: string | null
    fileWrittenAt: string
  }
): LinkSyncRequest {
  return {
    contractVersion: LINK_CONTRACT_VERSION,
    source: meta.source,
    linkVersion: meta.linkVersion,
    fileWrittenAt: meta.fileWrittenAt,
    sections: extraction.sections,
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
