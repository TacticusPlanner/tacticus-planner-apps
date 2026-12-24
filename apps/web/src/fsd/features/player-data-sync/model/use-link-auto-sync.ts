import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { useAnalyticsActions } from "@/shared/analytics"
import { readyData } from "@/shared/lib"
import { usePlayerChunk } from "@/shared/local-data"

import { readGameFileFromLink } from "./link-client"
import { guildWarSyncResult, isOtherAccount, onlyGuildWar } from "./link-sync"
import type { GuildWarSyncResult } from "./link-sync"
import { afterGameFileSent, parseGameFile, sendGameFile } from "./link-sync-run"

/** How the last quiet sync ended (`idle` before the first). `synced`: the war was written or was
 *  already up to date. `noLiveWar` / `warUnreadable`: see `GuildWarSyncResult`. `otherAccount`:
 *  the file is another account's, so nothing was sent (the Link dialog asks first; a quiet sync
 *  never sends it). */
export type LinkAutoSyncStatus =
  | "idle"
  | GuildWarSyncResult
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
 * mount (once the synced in-game name is read, so another account's file is never sent) and when the
 * tab comes back to the front, and on `syncNow`. Reads and parses like the Link dialog, with no
 * dialog, and sends only the Guild War section. `status` keeps the last settled result while a sync
 * runs (`syncing`); `checkedAt` is when a sync last found the war up to date, written or not.
 */
export function useLinkAutoSync(enabled: boolean) {
  const queryClient = useQueryClient()
  const { captureEvent } = useAnalyticsActions()
  const nameRead = usePlayerChunk("player-details", playerName)
  const nameReady = nameRead.status !== "loading"
  const syncedPlayerName = readyData(nameRead) ?? null
  const [status, setStatus] = useState<LinkAutoSyncStatus>("idle")
  const [syncing, setSyncing] = useState(false)
  const [checkedAt, setCheckedAt] = useState<string | null>(null)
  const running = useRef(false)
  const lastRunMs = useRef(0)

  const syncNow = useCallback(async () => {
    if (running.current || !nameReady) return
    running.current = true
    lastRunMs.current = Date.now()
    setSyncing(true)
    const finish = (
      result: Exclude<LinkAutoSyncStatus, "idle">,
      linkVersion: string | null,
      updatedSections = 0
    ) => {
      running.current = false
      setSyncing(false)
      setStatus(result)
      if (result === "synced") setCheckedAt(new Date().toISOString())
      if (result === "otherAccount") return
      captureEvent({
        type: "link_sync_finished",
        source: "link",
        result:
          result === "synced" ||
          result === "noLiveWar" ||
          result === "warUnreadable"
            ? "done"
            : result,
        linkVersion,
        updatedSections,
      })
    }

    const read = await readGameFileFromLink()
    if (read.status !== "ok") {
      finish(read.status, null)
      return
    }
    const parsed = await parseGameFile(read.text)
    if (!parsed) {
      finish("badFile", read.linkVersion)
      return
    }
    if (isOtherAccount(parsed.playerName, syncedPlayerName)) {
      finish("otherAccount", read.linkVersion)
      return
    }
    const file = {
      extraction: onlyGuildWar(parsed),
      source: "link" as const,
      linkVersion: read.linkVersion,
      fileWrittenAt: read.fileWrittenAt,
    }
    const outcomes = await sendGameFile(file)
    if (!outcomes) {
      finish("failed", read.linkVersion)
      return
    }
    await afterGameFileSent(file, outcomes, queryClient)
    finish(
      guildWarSyncResult(file.extraction, outcomes),
      read.linkVersion,
      outcomes.filter((outcome) => outcome.kind === "updated").length
    )
  }, [captureEvent, queryClient, syncedPlayerName, nameReady])

  const syncQuietly = useEffectEvent(() => void syncNow())

  // Syncing on open and on coming back to the tab subscribes to the page's visibility. The first
  // sync waits for the synced in-game name, which the account check needs.
  useEffect(() => {
    if (!enabled || !nameReady) return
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
  }, [enabled, nameReady])

  return { status, syncing, checkedAt, syncNow }
}
