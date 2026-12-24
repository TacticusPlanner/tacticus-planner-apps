import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { useAnalyticsActions } from "@/shared/analytics"
import { readyData } from "@/shared/lib"
import { usePlayerChunk } from "@/shared/local-data"

import { readGameFileFromLink } from "./link-client"
import { isOtherAccount } from "./link-sync"
import { afterGameFileSent, parseGameFile, sendGameFile } from "./link-sync-run"

/** Where a quiet sync stands. `otherAccount`: the file is another account's, so nothing was sent
 *  (the Link dialog asks first; a quiet sync never sends it). */
export type LinkAutoSyncStatus =
  | "idle"
  | "syncing"
  | "synced"
  | "notRunning"
  | "noGameFile"
  | "badFile"
  | "otherAccount"
  | "failed"

/** A tab coming back sooner than this after a sync does not sync again. */
const FOCUS_RESYNC_AFTER_MS = 60_000

const playerName = (chunk: { name: string } | null) => chunk?.name ?? null

/**
 * Guild War Auto mode's quiet sync through Link (spec: guild-war-offense): while `enabled`, syncs on
 * mount and when the tab comes back to the front, and on `syncNow`. Reads, parses and sends like the
 * Link dialog, with no dialog: a file of another account is left unsent.
 */
export function useLinkAutoSync(enabled: boolean) {
  const queryClient = useQueryClient()
  const { captureEvent } = useAnalyticsActions()
  const syncedPlayerName =
    readyData(usePlayerChunk("player-details", playerName)) ?? null
  const [status, setStatus] = useState<LinkAutoSyncStatus>("idle")
  const running = useRef(false)
  const lastRunMs = useRef(0)

  const syncNow = useCallback(async () => {
    if (running.current) return
    running.current = true
    lastRunMs.current = Date.now()
    setStatus("syncing")
    const finish = (
      result: Exclude<LinkAutoSyncStatus, "idle" | "syncing">,
      linkVersion: string | null,
      updatedSections = 0
    ) => {
      running.current = false
      setStatus(result)
      if (result === "otherAccount") return
      captureEvent({
        type: "link_sync_finished",
        source: "link",
        result: result === "synced" ? "done" : result,
        linkVersion,
        updatedSections,
      })
    }

    const read = await readGameFileFromLink()
    if (read.status !== "ok") {
      finish(read.status, null)
      return
    }
    const extraction = await parseGameFile(read.text)
    if (!extraction) {
      finish("badFile", read.linkVersion)
      return
    }
    if (isOtherAccount(extraction.playerName, syncedPlayerName)) {
      finish("otherAccount", read.linkVersion)
      return
    }
    const file = {
      extraction,
      source: "link" as const,
      linkVersion: read.linkVersion,
      fileWrittenAt: read.fileWrittenAt,
    }
    const outcomes = await sendGameFile(file)
    if (!outcomes) {
      finish("failed", read.linkVersion)
      return
    }
    await afterGameFileSent(file, queryClient)
    finish(
      "synced",
      read.linkVersion,
      outcomes.filter((outcome) => outcome.kind === "updated").length
    )
  }, [captureEvent, queryClient, syncedPlayerName])

  const syncQuietly = useEffectEvent(() => void syncNow())

  // Syncing on open and on coming back to the tab subscribes to the page's visibility.
  useEffect(() => {
    if (!enabled) return
    syncQuietly()
    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastRunMs.current >= FOCUS_RESYNC_AFTER_MS
      ) {
        syncQuietly()
      }
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [enabled])

  return { status, syncNow }
}
