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

/** One part of the schedule line: its copy key, the date (ISO) it shows and whether that is approximate. */
export type ScheduleNotePart =
  | { key: "running"; event: string; date: string; approximate: boolean }
  | { key: "runningUnknown"; date: string; approximate: boolean }
  | { key: "next"; date: string; approximate: boolean }

/**
 * The schedule line's parts: the running event (named when the game said which one) and its end,
 * then the next event's start. A projected (unconfirmed) date is approximate. Empty when the
 * calendar knows neither, so the line doesn't show.
 */
export function scheduleNoteParts(
  schedule: CampaignEventSchedule,
  runningName: string | null
): ScheduleNotePart[] {
  const parts: ScheduleNotePart[] = []
  const { running, next } = schedule
  if (running) {
    const end = { date: running.endUtc, approximate: !running.confirmed }
    parts.push(
      runningName
        ? { key: "running", event: runningName, ...end }
        : { key: "runningUnknown", ...end }
    )
  }
  if (next) {
    parts.push({
      key: "next",
      date: next.startUtc,
      approximate: !next.confirmed,
    })
  }
  return parts
}
