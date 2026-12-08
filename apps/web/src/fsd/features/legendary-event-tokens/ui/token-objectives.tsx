import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"

import { defeatAllIcon, useObjectiveLabel } from "@/entities/legendary-event"
import { HintTrigger, ObjectiveIcon } from "@/shared/ui"
import type { LegendaryEventLane } from "@/entities/legendary-event"

/** The cells a token clears: defeat-all as text, each objective with its icon (and name unless
 *  `compact`, where the name is the icon's hint). `large` is the Next token card's: 24px icons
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
          return (
            <ObjectiveItem
              compact={compact}
              className={item}
              icon={
                <ObjectiveIcon
                  className={cn("overflow-hidden rounded-md", iconSize)}
                  icon={{ src: defeatAllIcon }}
                />
              }
              id={0}
              key={id}
              label={t("progress.defeatAll")}
            />
          )
        }
        const objective = lane.unitsRestrictions.find(
          (entry) => entry.index === id - 1
        )
        if (!objective) return null
        const { label, icon } = objectiveLabel(objective)
        return (
          <ObjectiveItem
            compact={compact}
            className={item}
            icon={<ObjectiveIcon className={iconSize} icon={icon} />}
            id={id}
            key={id}
            label={label}
          />
        )
      })}
    </ul>
  )
}

/** One cleared objective: icon and name, or (compact) the icon alone, named by a hint that opens
 *  on tap too (audit X4). */
function ObjectiveItem({
  id,
  label,
  icon,
  compact,
  className,
}: {
  id: number
  label: string
  icon: ReactNode
  compact: boolean
  className: string
}) {
  return (
    <li className={className} data-objective={id}>
      {compact ? (
        <HintTrigger label={label}>{icon}</HintTrigger>
      ) : (
        <>
          {icon}
          <span>{label}</span>
        </>
      )}
    </li>
  )
}
