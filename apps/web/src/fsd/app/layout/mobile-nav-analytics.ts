import { useAnalyticsActions } from "@/shared/analytics"
import type { MobileNavTarget } from "@/shared/analytics"

const SECTION_TARGETS: Record<string, MobileNavTarget> = {
  "/home": "home",
  "/plan": "plan",
  "/dailies": "dailies",
  "/legendary-events": "legendaryEvents",
  "/library": "library",
  "/my-game": "myGame",
}

/** The analytics target of a bottom bar section link, or none for a path the bar never shows. */
export function mobileNavSectionTarget(
  path: string
): MobileNavTarget | undefined {
  return SECTION_TARGETS[path]
}

/** Reports a tap on the phone's bottom bar, More or Sync button, page picker or a header button
 *  (spec: product-analytics), as navigation "v3". */
export function useMobileNavTap() {
  const { captureEvent } = useAnalyticsActions()
  return (target: MobileNavTarget | undefined) => {
    if (!target) return
    captureEvent({ type: "mobile_nav_tapped", target, navVersion: "v3" })
  }
}
