import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { extractLinkSections, LinkFileError } from "@workspace/link-extractor"
import type { LinkExtraction } from "@workspace/link-extractor"

import {
  playerDataOverrideKey,
  postLinkSync,
} from "@/entities/player-data-override"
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

/**
 * The Link dialog's flow: read the game file (through Link, or a file the player picked), parse it,
 * warn when it belongs to another account, then send it right away and summarise what changed.
 */
export function useLinkSync(syncedPlayerName: string | null) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<LinkSyncPhase>({ phase: "idle" })

  const send = async (file: ReadFile) => {
    setState({ phase: "working" })
    try {
      const response = hasSectionsToSend(file.extraction)
        ? await postLinkSync(buildLinkSyncRequest(file.extraction, file))
        : null
      setState({
        phase: "done",
        outcomes: summarizeLinkSync(file.extraction, response),
      })
      // The sync rewrites Incursion, battle and Onslaught overrides and the sync state under one key.
      await queryClient.invalidateQueries({ queryKey: playerDataOverrideKey })
    } catch (error) {
      reportError(error)
      setState({ phase: "failed" })
    }
  }

  const accept = async (text: string, meta: Omit<ReadFile, "extraction">) => {
    let extraction: LinkExtraction
    try {
      extraction = await extractLinkSections(text)
    } catch (error) {
      if (!(error instanceof LinkFileError)) reportError(error)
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
    await accept(await file.text(), {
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
