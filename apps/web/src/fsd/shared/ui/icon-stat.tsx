import type { ReactNode } from "react"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

import { EntityIcon } from "./entity-icon"

/**
 * A game icon and a short value inside a tappable row (a battle row that opens its battle), named by
 * `label`: its tooltip with a mouse, and read in place of the value by a screen reader. A plain
 * tooltip, not a `HintTrigger`, because the row's own tap opens the detail that spells it out.
 */
export function IconStat({
  icon,
  label,
  children,
  className,
  "data-testid": testId,
}: {
  icon: string
  label: string
  children: ReactNode
  className?: string
  "data-testid"?: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular-nums",
            className
          )}
          data-testid={testId}
        >
          <EntityIcon alt="" size="icon" src={icon} />
          <span aria-hidden>{children}</span>
          <span className="sr-only">{label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
