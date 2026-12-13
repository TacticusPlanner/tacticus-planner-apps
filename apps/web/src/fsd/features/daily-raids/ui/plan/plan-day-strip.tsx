import { useEffect, useLayoutEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import type { DailyRaidsReadyViewModel } from "../../model/daily-raids.domain"
import type { PlanDayCells } from "../../model/plan-day-cells"
import { PlanDayCard } from "./plan-day-card"
import { useDragScroll } from "./use-drag-scroll"

export const PLAN_DAY_LIMIT = 3
const MIN_CARD_HEIGHT_PX = 448
// Page padding plus the strip's horizontal scrollbar.
const BOTTOM_GAP_PX = 56

export function PlanDayStrip({
  cellsByDay,
  jumpTo,
  onShowAll,
  raids,
  selectedUnitId,
  showAllDays,
}: {
  cellsByDay: PlanDayCells[]
  // A fresh object per jump, so jumping to the same day twice scrolls twice.
  jumpTo: { day: number } | undefined
  onShowAll: () => void
  raids: DailyRaidsReadyViewModel
  selectedUnitId: string | undefined
  showAllDays: boolean
}) {
  const { t } = useTranslation("dailies")
  const stripRef = useRef<HTMLDivElement>(null)
  const [mountedDays, setMountedDays] = useState<ReadonlySet<number>>(
    () =>
      new Set(Array.from({ length: PLAN_DAY_LIMIT }, (_, index) => index + 1))
  )
  useDragScroll(stripRef)

  // Cards are at least as tall as the viewport below the strip's own top edge, wherever that lands
  // (the blocker panel above can add height), so a short plan still fills the screen. A longer day
  // grows past that and the page scrolls once: there is no second scroll inside a card. Each card
  // keeps its own height (`items-start`), so a long day doesn't pad every other card with empty space.
  const [cardHeight, setCardHeight] = useState<number>()
  useLayoutEffect(() => {
    const strip = stripRef.current
    if (!strip) return
    const update = () =>
      setCardHeight(
        Math.max(
          MIN_CARD_HEIGHT_PX,
          Math.round(
            window.innerHeight -
              (strip.getBoundingClientRect().top + window.scrollY) -
              BOTTOM_GAP_PX
          )
        )
      )
    update()
    window.addEventListener("resize", update)
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(update)
    observer?.observe(document.body)
    return () => {
      window.removeEventListener("resize", update)
      observer?.disconnect()
    }
  }, [])

  const canObserveCards = typeof IntersectionObserver !== "undefined"
  const visibleDays = showAllDays
    ? raids.planDays
    : raids.planDays.slice(0, PLAN_DAY_LIMIT)
  const visibleCount = visibleDays.length

  // Grids mount when their card comes within about one card width of the strip and then stay;
  // without IntersectionObserver every grid mounts.
  useEffect(() => {
    const strip = stripRef.current
    if (!strip || !canObserveCards) return
    const cards = strip.querySelectorAll<HTMLElement>("[data-plan-day]")
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => Number((entry.target as HTMLElement).dataset.planDay))
        if (seen.length === 0) return
        setMountedDays((current) =>
          seen.every((day) => current.has(day))
            ? current
            : new Set([...current, ...seen])
        )
      },
      { root: strip, rootMargin: "0px 340px" }
    )
    cards.forEach((card) => observer.observe(card))
    return () => observer.disconnect()
  }, [visibleCount, canObserveCards])

  // The page reveals every day before jumping to an unrevealed one, so the card exists by now.
  // An effect, not the page's click handler: the revealed card only exists once this render commits.
  useEffect(() => {
    if (!jumpTo) return
    stripRef.current
      ?.querySelector(`[data-plan-day="${jumpTo.day}"]`)
      ?.scrollIntoView({ inline: "start", block: "nearest" })
  }, [jumpTo])

  return (
    <div
      ref={stripRef}
      className="relative flex cursor-grab items-start gap-3 overflow-x-auto pb-2 select-none active:cursor-grabbing"
      data-testid="plan-days"
      style={
        cardHeight !== undefined && cardHeight > 0
          ? ({ "--plan-card-h": `${cardHeight}px` } as CSSProperties)
          : undefined
      }
    >
      {visibleDays.map((day, index) => {
        const cells = cellsByDay[index]
        return cells ? (
          <PlanDayCard
            key={day.day}
            cells={cells}
            day={day}
            mounted={!canObserveCards || mountedDays.has(day.day)}
            raids={raids}
            selectedUnitId={selectedUnitId}
          />
        ) : null
      })}
      {!showAllDays && raids.planDays.length > PLAN_DAY_LIMIT ? (
        <div className="flex shrink-0 items-start">
          <Button variant="outline" onClick={onShowAll}>
            {t("plan.showAll")}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
