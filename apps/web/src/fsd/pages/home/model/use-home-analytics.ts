import { useCallback, useRef } from "react"

import { useAnalyticsActions } from "@/shared/analytics"
import type { HomeSection } from "@/shared/analytics"

/** Reports a tap on a phone Home item (spec: product-analytics), with its place in its section. */
export function useHomeItemTap() {
  const { captureEvent } = useAnalyticsActions()
  return useCallback(
    (section: HomeSection, target: string, position = 0) => {
      captureEvent({ type: "home_item_tapped", section, target, position })
    },
    [captureEvent]
  )
}

/** A carousel's scroll handler that reports the first swipe of this Home visit, and no more. */
export function useCarouselScrolledOnce(
  carousel: "quickLinks" | "rightNow" | "events"
) {
  const { captureEvent } = useAnalyticsActions()
  const reported = useRef(false)
  return useCallback(() => {
    if (reported.current) return
    reported.current = true
    captureEvent({ type: "home_carousel_scrolled", carousel })
  }, [captureEvent, carousel])
}
