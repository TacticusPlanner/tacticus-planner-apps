import { Skeleton } from "@workspace/ui/components/skeleton"

import type { NextTokenShape } from "../model/use-next-token-shape"

/** Rows the phone's Up next skeleton draws, as many as the table lists at most. */
const UP_NEXT_ROWS = ["1", "2", "3", "4", "5"]

/**
 * The Next token card's content while the token plan loads, about as tall as what replaces it, so
 * the page doesn't move when the plan arrives. A phone draws a planned token block by block (title,
 * objectives, team, reason, actions, then the stacked Up next rows), which runs past the screen's
 * end as the loaded card does.
 */
export function NextTokenSkeleton({
  shape,
  isMobile,
}: {
  shape: NextTokenShape
  isMobile: boolean
}) {
  if (shape === "empty") {
    return <Skeleton className="h-47 w-full rounded-lg" />
  }
  if (!isMobile) {
    return <Skeleton className="h-100 w-full rounded-lg @4xl/next-token:h-76" />
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-15 items-start justify-between gap-3">
        <Skeleton className="h-full w-32 rounded-lg" />
        <Skeleton className="h-8 w-32 rounded-lg" />
      </div>
      <Skeleton className="h-18 w-full rounded-lg" />
      <Skeleton className="h-33 w-full rounded-lg" />
      <Skeleton className="h-6 w-3/4 rounded-lg" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-12.5 w-full rounded-lg" />
        <Skeleton className="h-12.5 w-full rounded-lg" />
      </div>
      {shape === "bonus" ? (
        <div className="border-t pt-3">
          <Skeleton className="h-32 w-full rounded-lg" />
        </div>
      ) : (
        <div className="flex flex-col border-t pt-3">
          <Skeleton className="h-10 w-full rounded-lg" />
          {UP_NEXT_ROWS.map((row) => (
            <div className="h-32 border-b py-2 last:border-b-0" key={row}>
              <Skeleton className="size-full rounded-lg" />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
