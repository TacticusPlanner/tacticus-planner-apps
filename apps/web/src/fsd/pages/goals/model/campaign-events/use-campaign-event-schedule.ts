import { useMemo } from "react"
import type { CampaignId } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import { campaignDescriptor } from "@workspace/game-catalog"

import { MINUTE_MS, useCampaignDisplay, useNow } from "@/shared/lib"
import { useCatalogDataset, usePlayerChunk } from "@/shared/local-data"

import { campaignEventSchedule } from "./event-schedule"
import type { CampaignEventSchedule } from "./event-schedule"

const toActiveCampaignEventId = (
  liveProgress: PlayerDataChunkDto<"live-progress"> | null
) => liveProgress?.activeCampaignEventId ?? null

export type CampaignEventScheduleState = CampaignEventSchedule & {
  /** The event the game reports as running (synced), or null when none is or it is unknown. */
  activeEventId: CampaignId | null
  /** Its name from the catalog, or null when there is none or the catalog doesn't know it yet. */
  activeEventName: string | null
}

const NO_SCHEDULE: CampaignEventSchedule = { running: null, next: null }

/**
 * The Campaign Events planner's schedule: the running window and the next one from the events
 * calendar, and which event is running from synced live progress. A read still loading or failed
 * reads as nothing known, so the page never waits on it.
 */
export function useCampaignEventSchedule(): CampaignEventScheduleState {
  const nowMs = useNow(MINUTE_MS)
  const calendar = useCatalogDataset("events-calendar")
  const activeId = usePlayerChunk("live-progress", toActiveCampaignEventId)
  const calendarData = calendar.status === "ready" ? calendar.data : undefined
  const activeEventId = activeId.status === "ready" ? activeId.data : null
  const { name } = useCampaignDisplay()
  // Live progress is synced player data, so it can name an event before a catalog release does.
  const descriptor = activeEventId
    ? campaignDescriptor(activeEventId, "Standard")
    : undefined
  const activeEventName = descriptor ? name(descriptor) : null

  return useMemo(
    () => ({
      ...(calendarData
        ? campaignEventSchedule(calendarData, nowMs)
        : NO_SCHEDULE),
      activeEventId,
      activeEventName,
    }),
    [calendarData, nowMs, activeEventId, activeEventName]
  )
}
