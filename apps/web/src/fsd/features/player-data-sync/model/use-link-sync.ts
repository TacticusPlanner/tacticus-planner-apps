import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { extractLinkSections, LinkFileError } from "@workspace/link-extractor"
import type { LinkExtraction } from "@workspace/link-extractor"

import {
  playerDataOverrideKey,
  postLinkSync,
} from "@/entities/player-data-override"
import { useAnalyticsActions } from "@/shared/analytics"
import { reportError } from "@/shared/lib"

import { readGameFileFromLink } from "./link-client"
import {
  buildLinkSyncRequest,
  hasSectionsToSend,
  isOtherAccount,
  summarizeLinkSync,
} from "./link-sync"
import type { LinkSectionOutcome, LinkSyncSource } from "./link-sync"

type ReadFile = {
  extraction: LinkExtraction
  source: LinkSyncSource
  linkVersion: string | null
  fileWrittenAt: string
}

export type LinkSyncPhase =
  | { phase: "idle" }
  | { phase: "working" }
  | { phase: "notRunning" }
  | { phase: "noGameFile" }
  | { phase: "badFile" }
  | {
      phase: "confirmAccount"
      filePlayerName: string
      syncedPlayerName: string
      file: ReadFile
    }
  | { phase: "done"; outcomes: LinkSectionOutcome[] }
  | { phase: "failed" }

type SyncResult = "done" | "notRunning" | "noGameFile" | "badFile" | "failed"

/** Sends the file's sections (when any) and summarises the result; null when the upload failed. React
 *  Compiler skips hooks with branches inside try/catch, so the try/catch lives out here. */
async function sendFile(file: ReadFile): Promise<LinkSectionOutcome[] | null> {
  const request = hasSectionsToSend(file.extraction)
    ? buildLinkSyncRequest(file.extraction, file)
    : null
  try {
    const response = request ? await postLinkSync(request) : null
    return summarizeLinkSync(file.extraction, response)
  } catch (error) {
    reportError(error)
    return null
  }
}

/** The file's sections, or null when the text is not a game file. */
async function parseFile(text: string): Promise<LinkExtraction | null> {
  try {
    return await extractLinkSections(text)
  } catch (error) {
    if (!(error instanceof LinkFileError)) reportError(error)
    return null
  }
}

/** The picked file's text, or null when the browser can't read it (gone, or being rewritten). */
async function readUpload(file: File): Promise<string | null> {
  try {
    return await file.text()
  } catch {
    return null
  }
}

/**
 * The Link dialog's flow: read the game file (through Link, or a file the player picked), parse it,
 * warn when it belongs to another account, then send it right away and summarise what changed.
 */
export function useLinkSync(syncedPlayerName: string | null) {
  const queryClient = useQueryClient()
  const { captureEvent } = useAnalyticsActions()
  const [state, setState] = useState<LinkSyncPhase>({ phase: "idle" })

  const report = (
    source: LinkSyncSource,
    result: SyncResult,
    linkVersion: string | null,
    updatedSections = 0
  ) => {
    captureEvent({
      type: "link_sync_finished",
      source,
      result,
      linkVersion,
      updatedSections,
    })
  }

  const send = async (file: ReadFile) => {
    setState({ phase: "working" })
    const outcomes = await sendFile(file)
    if (!outcomes) {
      report(file.source, "failed", file.linkVersion)
      setState({ phase: "failed" })
      return
    }
    report(
      file.source,
      "done",
      file.linkVersion,
      outcomes.filter((outcome) => outcome.kind === "updated").length
    )
    setState({ phase: "done", outcomes })
    // The sync rewrites Incursion, battle and Onslaught overrides and the sync state under one key.
    await queryClient.invalidateQueries({ queryKey: playerDataOverrideKey })
  }

  const accept = async (text: string, meta: Omit<ReadFile, "extraction">) => {
    const extraction = await parseFile(text)
    if (!extraction) {
      report(meta.source, "badFile", meta.linkVersion)
      setState({ phase: "badFile" })
      return
    }
    const file = { extraction, ...meta }
    if (
      syncedPlayerName &&
      extraction.playerName &&
      isOtherAccount(extraction.playerName, syncedPlayerName)
    ) {
      setState({
        phase: "confirmAccount",
        filePlayerName: extraction.playerName,
        syncedPlayerName,
        file,
      })
      return
    }
    await send(file)
  }

  const syncFromLink = async () => {
    setState({ phase: "working" })
    const read = await readGameFileFromLink()
    if (read.status !== "ok") {
      report("link", read.status, null)
      setState({ phase: read.status })
      return
    }
    await accept(read.text, {
      source: "link",
      linkVersion: read.linkVersion,
      fileWrittenAt: read.fileWrittenAt,
    })
  }

  const syncFromUpload = async (file: File) => {
    setState({ phase: "working" })
    const text = await readUpload(file)
    if (text === null) {
      // A read error is passing (the game may be rewriting the file): picking it again can work.
      report("upload", "failed", null)
      setState({ phase: "failed" })
      return
    }
    await accept(text, {
      source: "upload",
      linkVersion: null,
      fileWrittenAt: new Date(file.lastModified).toISOString(),
    })
  }

  const confirmAccount = async () => {
    if (state.phase !== "confirmAccount") return
    await send(state.file)
  }

  return {
    state,
    syncFromLink,
    syncFromUpload,
    confirmAccount,
    reset: () => setState({ phase: "idle" }),
  }
}
