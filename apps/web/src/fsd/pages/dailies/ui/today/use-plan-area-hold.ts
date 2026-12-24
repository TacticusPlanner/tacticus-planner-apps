import { useEffect, useLayoutEffect, useRef, useState } from "react"
import type { FocusEvent } from "react"

import type { DailyRaidsViewModel } from "@/features/daily-raids"

import { canReleaseHold, planAreaHold } from "../../model/today/plan-area-hold"
import type { PlanAreaHold } from "../../model/today/plan-area-hold"

const FOCUSABLE = "a[href], button:not(:disabled), [tabindex='0']"

/** Where a card starts on the screen; null while it is hidden or left out. */
function topOf(card: HTMLElement | null) {
  return card && card.offsetHeight > 0 ? card.getBoundingClientRect().top : null
}

/** Sets the hold ahead of React's own render of it, so the page has its final height at once. */
function applyHold(area: HTMLElement, hold: PlanAreaHold | null) {
  area.style.height = hold?.kind === "clip" ? `${hold.height}px` : ""
  area.style.minHeight = hold?.kind === "reserve" ? `${hold.height}px` : ""
}

const scrollTo = (top: number) => window.scrollTo({ top, behavior: "instant" })

/**
 * Measures Today's cards for `planAreaHold` whenever a sync or an edited goal changes the raids.
 * `pageRef` goes on the page, `areaRef` on the plan area, `bonusRef` and `shopsRef` on the two cards
 * that follow it, and `showAllRef` on the strip over a clipped list's end.
 *
 * `listKey` names what the player picks about the list (Group by, Sort, the daily energy) and the
 * day: a list that changed for one of those takes its own height. `hasRaids` says whether the plan
 * area lists any raid: the first list after a loading or empty plan takes its own height too. The hold
 * also ends once the cards below are off the screen or the page changes width; `showAll` ends it on
 * the player's own tap.
 */
export function usePlanAreaHold(
  raids: DailyRaidsViewModel,
  { hasRaids, listKey }: { hasRaids: boolean; listKey: string }
) {
  const pageRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const bonusRef = useRef<HTMLDivElement>(null)
  const shopsRef = useRef<HTMLDivElement>(null)
  const showAllRef = useRef<HTMLDivElement>(null)
  // Where the two cards started as last painted. Kept relative to the page, so a notice appearing
  // above it doesn't count as a move.
  const painted = useRef<{ bonus: number | null; shops: number | null }>({
    bonus: null,
    shops: null,
  })
  const paintedScroll = useRef(0)
  const shownList = useRef({ hasRaids, listKey })
  const [hold, setHold] = useState<PlanAreaHold | null>(null)

  const recordLayout = () => {
    paintedScroll.current = window.scrollY
    const pageTop = pageRef.current?.getBoundingClientRect().top ?? 0
    const offset = (top: number | null) => (top === null ? null : top - pageTop)
    painted.current = {
      bonus: offset(topOf(bonusRef.current)),
      shops: offset(topOf(shopsRef.current)),
    }
  }

  // Before the browser paints the new raids, so the unheld layout is never on screen.
  useLayoutEffect(() => {
    const page = pageRef.current
    const area = areaRef.current
    if (!page || !area) return
    const previous = shownList.current
    shownList.current = { hasRaids, listKey }
    // Measured without the previous hold.
    applyHold(area, null)
    if (
      !previous.hasRaids ||
      raids.status !== "ready" ||
      previous.listKey !== listKey
    ) {
      setHold(null)
      return
    }
    const areaRect = area.getBoundingClientRect()
    const pageTop = page.getBoundingClientRect().top
    const bonusTop = topOf(bonusRef.current)
    const shopsTop = topOf(shopsRef.current)
    // The first card after the plan, now and as last painted. A Bonus raids card that just appeared
    // is compared with Shops, whose place it takes: its own height is not the plan's to make up for.
    // One that left (often into the plan area) leaves its height to the plan.
    const first = bonusTop ?? shopsTop
    const firstBefore =
      bonusTop === null
        ? painted.current.shops
        : (painted.current.bonus ?? painted.current.shops)
    // Beside the plan (four tracks) nothing it does moves the cards.
    if (first === null || firstBefore === null || first < areaRect.bottom) {
      setHold(null)
      return
    }
    // Laying out the new list may have moved the scroll position already (the page ends sooner, or
    // scroll anchoring). Everything below is measured from where the player last saw the page.
    const moved = window.scrollY - paintedScroll.current
    const before = pageTop + moved + firstBefore
    const next = planAreaHold({
      after: first + moved,
      before,
      naturalHeight: areaRect.height,
      viewportHeight: window.innerHeight,
    })
    applyHold(area, next)
    setHold(next)
    if (next) {
      if (moved !== 0) scrollTo(paintedScroll.current)
    } else if (
      before <= 0 &&
      shopsTop !== null &&
      painted.current.shops !== null &&
      !CSS.supports("overflow-anchor", "auto")
    ) {
      // The plan changed above the screen. Other browsers scroll along with it themselves (scroll
      // anchoring), so the cards on screen stay in place; Safari doesn't.
      scrollTo(
        paintedScroll.current + shopsTop - pageTop - painted.current.shops
      )
    }
  }, [raids, hasRaids, listKey])

  // After the measuring above: every render records where it left the cards for the next change.
  useLayoutEffect(recordLayout)

  useEffect(() => {
    const page = pageRef.current
    if (!page) return
    let width = page.clientWidth
    // Changes inside a card (a card's own data) don't render the dashboard.
    const observer = new ResizeObserver(() => {
      recordLayout()
      if (page.clientWidth !== width) {
        width = page.clientWidth
        setHold(null)
      }
    })
    observer.observe(page)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onScroll = () => {
      paintedScroll.current = window.scrollY
      if (!hold) return
      const top = topOf(bonusRef.current) ?? topOf(shopsRef.current)
      if (top !== null && canReleaseHold(hold, top, window.innerHeight)) {
        setHold(null)
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [hold])

  /** Whether a control in the plan area is past a clipped list's end, or under the strip there. */
  const isCutOff = (control: Element) => {
    const strip = showAllRef.current
    return (
      strip !== null &&
      !strip.contains(control) &&
      control.getBoundingClientRect().bottom > strip.getBoundingClientRect().top
    )
  }

  /** Keyboard focus moving into the clipped part shows the whole list. */
  const onAreaFocus = ({ currentTarget, target }: FocusEvent<HTMLElement>) => {
    // React also reports focus inside a drawer opened from a row, which is not in the area.
    if (
      currentTarget.contains(target) &&
      target.matches(":focus-visible") &&
      isCutOff(target)
    ) {
      setHold(null)
    }
  }

  /** Shows the whole list, with focus on the first row that was cut off: the button goes away. */
  const showAll = () => {
    const area = areaRef.current
    const next =
      [...(area?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].find(
        isCutOff
      ) ?? area
    next?.focus({ preventScroll: true })
    setHold(null)
  }

  return {
    areaRef,
    bonusRef,
    hold,
    onAreaFocus,
    pageRef,
    shopsRef,
    showAll,
    showAllRef,
  }
}
