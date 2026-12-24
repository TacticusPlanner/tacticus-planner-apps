import { LEGENDARY_EVENT_RUN_DURATION_MS } from "./lifecycle"
import type { LegendaryEventSchedule } from "./lifecycle"
import { legendaryEventRunDates } from "./run-dates"

/** One announced run: which event it belongs to, and when it starts and ends. */
export interface AnnouncedLegendaryEventRun {
  eventId: string
  startMs: number
  endMs: number
}

/**
 * The first announced run, of any event, that starts after `nowMs`: while a run is live, the one after
 * it. Estimated starts are left out, since several events share the same estimate and none can be named
 * as the next. Null when no later run is announced.
 */
export function nextAnnouncedLegendaryEventRun(
  events: readonly (LegendaryEventSchedule & { id: string })[],
  nowMs: number
): AnnouncedLegendaryEventRun | null {
  let next: AnnouncedLegendaryEventRun | null = null
  for (const event of events) {
    for (const { startMs, estimated } of legendaryEventRunDates(event).starts) {
      if (startMs === null || estimated || startMs <= nowMs) continue
      if (next !== null && startMs >= next.startMs) continue
      next = {
        eventId: event.id,
        startMs,
        endMs: startMs + LEGENDARY_EVENT_RUN_DURATION_MS,
      }
    }
  }
  return next
}
