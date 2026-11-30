import type { ReactNode } from "react"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"

/**
 * A Home list card's loading placeholder, the size the loaded card will be: `rows` two-line tiles
 * (`min-h-18.5`, as `HomeEventTile`, a project row and a Daily raids location are) and the "Show
 * more" button under them when `more`. No rows draws the message the card will show instead
 * (one line of text unless `messageClassName` sizes it).
 */
export function HomeListSkeleton({
  rows,
  more,
  rowClassName = "rounded-xl",
  messageClassName = "h-5 w-48",
  children,
  "data-testid": testId,
}: {
  rows: number
  more: boolean
  /** The loaded rows' corner radius. */
  rowClassName?: string
  /** The size of the message the card shows when it has no rows. */
  messageClassName?: string
  /** Screen-reader text. */
  children?: ReactNode
  "data-testid"?: string
}) {
  return (
    <div className="flex flex-col gap-2" data-testid={testId}>
      {children}
      {rows === 0 ? (
        <Skeleton className={cn("rounded-md", messageClassName)} />
      ) : (
        Array.from({ length: rows }, (_, index) => (
          <Skeleton className={cn("h-18.5 w-full", rowClassName)} key={index} />
        ))
      )}
      {/* A small ghost button: 28px, 40px on a touch screen. */}
      {more ? (
        <Skeleton className="h-7 w-28 rounded-md pointer-coarse:h-10" />
      ) : null}
    </div>
  )
}
