import { useEffect, useRef } from "react"
import { useLocation } from "react-router"

/** The id of the hub's first upcoming group (Up next, else Not announced yet), and the hash that
 *  asks for it: Home's "See all upcoming" links to `/legendary-events#upcoming`. */
export const HUB_UPCOMING_ID = "upcoming"

/**
 * Brings the hub's upcoming groups into view once on arrival when the link's hash asks for them.
 * Waits until the groups are on the page (`ready`), since the hub loads its events first. Runs once
 * per history entry, so later re-renders (the minute clock) never jump again.
 */
export function useUpcomingJump(ready: boolean) {
  const { hash, key } = useLocation()
  const wanted = hash === `#${HUB_UPCOMING_ID}`
  const jumpedFor = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!wanted || !ready || jumpedFor.current === key) return
    const target = document.getElementById(HUB_UPCOMING_ID)
    if (!target) return
    jumpedFor.current = key
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    target.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    })
  }, [wanted, ready, key])
}
