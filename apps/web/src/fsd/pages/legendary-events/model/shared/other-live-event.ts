import { deriveLegendaryEventLifecycle } from "@/entities/legendary-event"
import type { LegendaryEvent } from "@/entities/legendary-event"

type ScheduledEvent = Pick<LegendaryEvent, "id" | "eventStageStartDatesUtc">

export interface OtherLiveEvent<TEvent> {
  event: TEvent
  /** Its run is over, but the player last synced during it, so the figures still date from it. */
  ended: boolean
}

/**
 * The event whose progress the Tacticus API may have sent in place of `eventId`'s: while one
 * Legendary Event runs, the API can return that event's figures for the others. Either an event
 * live at `nowMs`, or one that was live at the last sync (`syncedAtMs`, null when unknown). Null
 * for an event that is itself live at that instant, has finished or is unknown.
 */
export function otherLiveEvent<TEvent extends ScheduledEvent>(
  events: readonly TEvent[],
  eventId: string,
  nowMs: number,
  syncedAtMs: number | null
): OtherLiveEvent<TEvent> | null {
  const own = events.find((event) => event.id === eventId)
  if (!own) return null
  if (deriveLegendaryEventLifecycle(own, nowMs).state === "archived") {
    return null
  }
  const liveAt = (ms: number) => {
    const isLive = (event: TEvent) =>
      deriveLegendaryEventLifecycle(event, ms).state === "active"
    return isLive(own) ? undefined : events.find((event) => isLive(event))
  }
  const live = liveAt(nowMs)
  if (live) return { event: live, ended: false }
  const synced = syncedAtMs === null ? undefined : liveAt(syncedAtMs)
  return synced ? { event: synced, ended: true } : null
}
