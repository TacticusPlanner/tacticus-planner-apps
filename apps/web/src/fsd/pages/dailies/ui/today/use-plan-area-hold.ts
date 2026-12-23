import { useEffect, useLayoutEffect, useRef, useState } from "react"
import type { FocusEvent, RefObject } from "react"

import type { DailyRaidsViewModel } from "@/features/daily-raids"

import { canReleaseHold, planAreaHold } from "../../model/today/plan-area-hold"
import type { PlanAreaHold } from "../../model/today/plan-area-hold"

/** Where a card starts on the screen; null while it is hidden or left out. */
function topOf(card: HTMLElement | null) {
  return card && card.offsetHeight > 0 ? card.getBoundingClientRect().top : null
}

type PaintedOffsets = { bonus: number | null; shops: number | null }

function offsetsOf(
  pageRef: RefObject<HTMLElement | null>,
  bonusRef: RefObject<HTMLElement | null>,
  shopsRef: RefObject<HTMLElement | null>
): PaintedOffsets {
  const pageTop = pageRef.current?.getBoundingClientRect().top ?? 0
  const offset = (top: number | null) => (top === null ? null : top - pageTop)
  return {
    bonus: offset(topOf(bonusRef.current)),
    shops: offset(topOf(shopsRef.current)),
  }
}

/**
 * Measures Today's cards for `planAreaHold` whenever the raids change (a sync, an edited goal).
 * `pageRef` goes on the page, `areaRef` on the plan area, and `bonusRef` and `shopsRef` on the two
 * cards that follow it: it holds for Bonus raids while that card stays, else for Shops. The hold ends by itself once the cards below are
 * off the screen or the page changes width; `release` ends it on the player's own tap.
 */
export function usePlanAreaHold(raids: DailyRaidsViewModel) {
  const pageRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const bonusRef = useRef<HTMLDivElement>(null)
  const shopsRef = useRef<HTMLDivElement>(null)
  // Where the page and the two cards started, as last painted. Kept relative to the page, so
  // scrolling since then doesn't matter.
  const painted = useRef<PaintedOffsets>({ bonus: null, shops: null })
  const [hold, setHold] = useState<PlanAreaHold | null>(null)
  const release = () => setHold(null)

  // Before the browser paints the new raids, so the unheld layout is never on screen.
  useLayoutEffect(() => {
    const page = pageRef.current
    const area = areaRef.current
    if (!page || !area) return
    // Measured without the previous hold.
    const heldStyle = area.style.cssText
    area.style.cssText = ""
    const areaRect = area.getBoundingClientRect()
    const pageTop = page.getBoundingClientRect().top
    const bonusTop = topOf(bonusRef.current)
    const holdsBonus = bonusTop !== null && painted.current.bonus !== null
    const after = holdsBonus ? bonusTop : topOf(shopsRef.current)
    const before = holdsBonus ? painted.current.bonus : painted.current.shops
    area.style.cssText = heldStyle
    // Beside the plan (four tracks) nothing it does moves the cards.
    const stacked = after !== null && after >= areaRect.bottom
    setHold(
      stacked && before !== null
        ? planAreaHold({
            after,
            before: pageTop + before,
            naturalHeight: areaRect.height,
            viewportHeight: window.innerHeight,
          })
        : null
    )
  }, [raids])

  // After the measuring above: every render records where it left the cards for the next change.
  useLayoutEffect(() => {
    painted.current = offsetsOf(pageRef, bonusRef, shopsRef)
  })

  useEffect(() => {
    const page = pageRef.current
    if (!page) return
    let width = page.clientWidth
    // Changes inside a card (Group by, a card's own data) don't render the dashboard.
    const observer = new ResizeObserver(() => {
      painted.current = offsetsOf(pageRef, bonusRef, shopsRef)
      if (page.clientWidth !== width) {
        width = page.clientWidth
        setHold(null)
      }
    })
    observer.observe(page)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!hold) return
    const onScroll = () => {
      const top = topOf(bonusRef.current) ?? topOf(shopsRef.current)
      if (top !== null && canReleaseHold(hold, top, window.innerHeight)) {
        setHold(null)
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [hold])

  /** Keyboard focus moving into the clipped part shows the whole list. */
  const onAreaFocus = (event: FocusEvent<HTMLElement>) => {
    if (
      hold?.kind === "clip" &&
      event.target.getBoundingClientRect().bottom >
        event.currentTarget.getBoundingClientRect().bottom
    ) {
      release()
    }
  }

  return { areaRef, bonusRef, hold, onAreaFocus, pageRef, release, shopsRef }
}
