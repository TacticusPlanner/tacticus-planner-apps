import { useEffect, useRef } from "react"
import { useParams } from "react-router"

import { useAnalyticsActions } from "@/shared/analytics"

import type { LegendaryEventTab } from "./legendary-event-tabs"

/**
 * Reports the event page's tab once it is settled (`ready`: the default tab depends on the event's
 * lifecycle) and again on each tab change. Page views name the tab in the path but not which event
 * it is, nor which tab the bare event path opened (LE audit 4, X1).
 */
export function useReportTabViewed(
  eventId: string,
  tab: LegendaryEventTab,
  ready: boolean
): void {
  const { tab: tabParam } = useParams()
  const { captureEvent } = useAnalyticsActions()
  const reported = useRef<LegendaryEventTab | null>(null)
  const isDefault = tabParam === undefined
  useEffect(() => {
    if (!ready || reported.current === tab) return
    reported.current = tab
    captureEvent({
      type: "legendary_event_tab_viewed",
      eventId,
      tab,
      isDefault,
    })
  }, [captureEvent, eventId, isDefault, ready, tab])
}
