import { useOutletContext } from "react-router"

import type { SurvivalEvent, SurvivalEventStatus } from "./survival-event"

/** What the layout hands every tab: the shown event, its status now, and that time. */
export interface SurvivalContext {
  event: SurvivalEvent
  status: SurvivalEventStatus
  /** The time the page judges status by. */
  now: number
}

export function useSurvivalContext() {
  return useOutletContext<SurvivalContext>()
}
