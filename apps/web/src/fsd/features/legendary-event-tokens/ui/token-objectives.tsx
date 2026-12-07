import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import { defeatAllIcon, useObjectiveLabel } from "@/entities/legendary-event"
import { ObjectiveIcon } from "@/shared/ui"
import type { LegendaryEventLane } from "@/entities/legendary-event"

/** The cells a token clears: defeat-all as text, each objective with its icon (and name unless
 *  `compact`, where the name is the icon's tooltip). `large` is the Next token card's: 24px icons
 *  and `text-sm` names, so the restrictions read at a glance on a phone. */
export function TokenObjectives({
  lane,
  clearedIds,
  compact = false,
  large = false,
  className,
}: {
  lane: Pick<LegendaryEventLane, "unitsRestrictions">
  clearedIds: readonly number[]
  compact?: boolean
  large?: boolean
  className?: string
}) {
  const { t } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const item = cn(
    "flex items-center",
    large ? "gap-1.5 text-sm" : "gap-1 text-xs"
  )
  const iconSize = large ? "size-icon-md" : undefined
  return (
    <ul
      className={cn(
        "flex min-w-0 flex-wrap items-center",
        large ? "gap-x-3 gap-y-1.5" : "gap-1.5",
        className
      )}
      data-testid="token-objectives"
    >
      {clearedIds.map((id) => {
        if (id === 0) {
          const label = t("progress.defeatAll")
          return (
            <Tooltip key={id}>
              <TooltipTrigger asChild>
                <li className={item} data-objective="0">
                  <ObjectiveIcon
                    className={cn("overflow-hidden rounded-md", iconSize)}
                    icon={{ src: defeatAllIcon }}
                  />
                  <span className={cn(compact && "sr-only")}>{label}</span>
                </li>
              </TooltipTrigger>
              <TooltipContent>{label}</TooltipContent>
            </Tooltip>
          )
        }
        const objective = lane.unitsRestrictions.find(
          (entry) => entry.index === id - 1
        )
        if (!objective) return null
        const { label, icon } = objectiveLabel(objective)
        return (
          <Tooltip key={id}>
            <TooltipTrigger asChild>
              <li className={item} data-objective={id}>
                <ObjectiveIcon className={iconSize} icon={icon} />
                <span className={cn(compact && "sr-only")}>{label}</span>
              </li>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        )
      })}
    </ul>
  )
}
