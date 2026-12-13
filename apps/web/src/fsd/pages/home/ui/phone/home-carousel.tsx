import type { ReactNode } from "react"
import { cn } from "@workspace/ui/lib/utils"

import { useCarouselScrolledOnce } from "../../model/use-home-analytics"

/**
 * A phone Home carousel: one row that scrolls sideways, edge to edge (it reaches past the page
 * padding), each item snapping to the start. Its first swipe of the visit is reported.
 */
export function HomeCarousel({
  carousel,
  children,
  className,
  label,
  "data-testid": testId,
}: {
  carousel: "quickLinks" | "rightNow" | "events"
  children: ReactNode
  className?: string
  label: string
  "data-testid"?: string
}) {
  const onScroll = useCarouselScrolledOnce(carousel)
  return (
    <ul
      aria-label={label}
      className={cn(
        "-mx-4 no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4",
        className
      )}
      data-testid={testId}
      onScroll={onScroll}
    >
      {children}
    </ul>
  )
}

/** A Home section's heading row: its title, and a link or summary at the right. */
export function HomeSectionHeading({
  action,
  id,
  title,
}: {
  action?: ReactNode
  id?: string
  title: string
}) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <h2 className="text-lg font-semibold" id={id}>
        {title}
      </h2>
      {action}
    </div>
  )
}
