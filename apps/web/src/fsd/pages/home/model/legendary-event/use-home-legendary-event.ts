import {
  useLegendaryEventRoster,
  useLegendaryEvents,
  useLegendaryEventsProgress,
  useMinuteNow,
} from "@/entities/legendary-event"

import { buildHomeLegendaryEventViewModel } from "./home-legendary-event.view-model"
import type { HomeLegendaryEventViewModel } from "./home-legendary-event.view-model"

/** Home's Legendary Event card, from the catalog events and the synced progress and roster.
 *  Re-renders each minute for its countdown. */
export function useHomeLegendaryEvent(): HomeLegendaryEventViewModel & {
  nowMs: number
} {
  const events = useLegendaryEvents()
  const progress = useLegendaryEventsProgress()
  const roster = useLegendaryEventRoster()
  const nowMs = useMinuteNow()
  const viewModel = buildHomeLegendaryEventViewModel({
    events,
    progress,
    roster,
    nowMs,
  })
  return { ...viewModel, nowMs }
}
