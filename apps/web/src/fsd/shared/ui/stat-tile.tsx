import type { ReactNode } from "react"
import { cn } from "@workspace/ui/lib/utils"

import { hasNode } from "../lib"

/**
 * One figure in a card: a muted label, the value (large, tabular) and an optional caption. `alert`
 * gives it a destructive border, only when it needs action.
 */
export function StatTile({
  label,
  value,
  caption,
  alert = false,
  valueClassName,
  className,
}: {
  label: ReactNode
  value: ReactNode
  caption?: ReactNode
  alert?: boolean
  valueClassName?: string
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-lg border bg-card p-3",
        alert && "border-destructive",
        className
      )}
    >
      <span className="text-xs text-muted-foreground">{label}</span>
      <span
        className={cn(
          "truncate text-2xl font-semibold tabular-nums",
          valueClassName
        )}
      >
        {value}
      </span>
      {hasNode(caption) ? (
        <span className="text-xs text-muted-foreground">{caption}</span>
      ) : null}
    </div>
  )
}
