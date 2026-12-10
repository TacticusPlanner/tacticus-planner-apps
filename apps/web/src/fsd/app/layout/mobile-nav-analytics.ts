import { useAnalyticsActions } from "@/shared/analytics"
import type { MobileNavTarget } from "@/shared/analytics"

/** Which phone navigation drew a tap: today's bar ("v1") or the page picker header and five-slot
 *  bar behind VITE_MOBILE_NAV_V2 ("v2"). */
export type MobileNavVersion = "v1" | "v2"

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

/** Reports a tap on the phone's bottom bar, Menu button or page picker (spec: product-analytics). */
export function useMobileNavTap(navVersion: MobileNavVersion) {
  const { captureEvent } = useAnalyticsActions()
  return (target: MobileNavTarget | undefined) => {
    if (!target) return
    captureEvent({ type: "mobile_nav_tapped", target, navVersion })
  }
}
