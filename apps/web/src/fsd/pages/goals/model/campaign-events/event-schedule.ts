import type { EventsCalendarStorageModel } from "@workspace/game-catalog"

// The calendar's definition id for a campaign-event window. It carries no campaign identity, so it
// gives only dates; which event is running comes from `live-progress.activeCampaignEventId`.
const CAMPAIGN_EVENT_DEFINITION_ID = "campaign-event"

/** A campaign-event window from the calendar; `confirmed` is false on a projected placeholder. */
export type CampaignEventWindow = {
  startUtc: string
  endUtc: string
  confirmed: boolean
}

export type CampaignEventSchedule = {
  /** The window running now (start inclusive, end exclusive), or null. */
  running: CampaignEventWindow | null
  /** The earliest window that has not started yet, or null when none is scheduled. */
  next: CampaignEventWindow | null
}

/**
 * When campaign events run, from the events calendar: the window running at `nowMs` and the next
 * one. The calendar repeats a multi-day entry under each of its dates, so windows are read by start.
 */
export function campaignEventSchedule(
  calendar: readonly Pick<
    EventsCalendarStorageModel,
    "definitionId" | "startUtc" | "endUtc" | "confirmed"
  >[],
  nowMs: number
): CampaignEventSchedule {
  const windows = calendar
    .filter((entry) => entry.definitionId === CAMPAIGN_EVENT_DEFINITION_ID)
    .map(({ startUtc, endUtc, confirmed }) => ({ startUtc, endUtc, confirmed }))
    .toSorted((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc))
  return {
    running:
      windows.find(
        (window) =>
          Date.parse(window.startUtc) <= nowMs &&
          nowMs < Date.parse(window.endUtc)
      ) ?? null,
    next: windows.find((window) => Date.parse(window.startUtc) > nowMs) ?? null,
  }
}
