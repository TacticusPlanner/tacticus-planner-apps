import { useEffect, useRef } from "react"
import { useLocation } from "react-router"

import { TODAY_PLAN_ID, wantsTodayPlanJump } from "@/features/daily-raids"

/**
 * Brings Today's plan into view once on arrival when the link asked for it (Home's "Open today's
 * raids" on a phone). Waits for the plan to settle (`settled`), since the glance tiles above it
 * change height when the plan loads. Runs once per history entry, so later re-renders and filter
 * changes never jump again.
 */
export function useTodayPlanJump(settled: boolean) {
  const location = useLocation()
  const { key } = location
  const wanted = wantsTodayPlanJump(location.state)
  const jumpedFor = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!wanted || !settled || jumpedFor.current === key) return
    const target = document.getElementById(TODAY_PLAN_ID)
    if (!target) return
    jumpedFor.current = key
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    target.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    })
  }, [wanted, settled, key])
}
