import {
  useLegendaryEventRoster,
  useLegendaryEventSyncTimes,
  useLegendaryEvents,
  useLegendaryEventsProgress,
  useMinuteNow,
} from "@/entities/legendary-event"

import { buildHomeLegendaryEventViewModel } from "./home-legendary-event.view-model"
import type { HomeLegendaryEventViewModel } from "./home-legendary-event.view-model"

/** Home's Legendary Event card, from the catalog events, the synced progress and roster, and the
 *  instant the progress was synced. Re-renders each minute for its countdowns. */
export function useHomeLegendaryEvent(): HomeLegendaryEventViewModel & {
  nowMs: number
} {
  const events = useLegendaryEvents()
  const progress = useLegendaryEventsProgress()
  const roster = useLegendaryEventRoster()
  const syncTimes = useLegendaryEventSyncTimes()
  const nowMs = useMinuteNow()
  const viewModel = buildHomeLegendaryEventViewModel({
    events,
    progress,
    roster,
    progressObservedAtMs:
      syncTimes.status === "ready" ? syncTimes.data.progressObservedAtMs : null,
    nowMs,
  })
  return { ...viewModel, nowMs }
}
