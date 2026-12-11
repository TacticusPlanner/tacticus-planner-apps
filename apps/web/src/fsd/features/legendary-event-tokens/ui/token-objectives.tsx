import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"

import { defeatAllIcon, useObjectiveLabel } from "@/entities/legendary-event"
import { HintTrigger, ObjectiveIcon } from "@/shared/ui"
import type { LegendaryEventLane } from "@/entities/legendary-event"

/** The cells a token clears: defeat-all as text, each objective with its icon (and name unless
 *  `compact`, where the icons are one hint target naming them all). `large` is the Next token card's: chips with 24px icons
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
  const iconSize = large ? "size-icon-md" : undefined
  const items = clearedIds.flatMap((id) => {
    if (id === 0) {
      return [
        {
          id,
          label: t("progress.defeatAll"),
          icon: (
            <ObjectiveIcon
              className={cn("overflow-hidden rounded-md", iconSize)}
              icon={{ src: defeatAllIcon }}
            />
          ),
        },
      ]
    }
    const objective = lane.unitsRestrictions.find(
      (entry) => entry.index === id - 1
    )
    if (!objective) return []
    const { label, icon } = objectiveLabel(objective)
    return [
      { id, label, icon: <ObjectiveIcon className={iconSize} icon={icon} /> },
    ]
  })
  if (compact) {
    // The icons in one hint naming them all, so the target is the whole group (44px on touch)
    // rather than a 20px button per icon (LE audit 2, X5).
    return (
      <HintTrigger
        className={cn(
          "relative gap-1.5 pointer-coarse:after:absolute pointer-coarse:after:-inset-3",
          className
        )}
        data-testid="token-objectives"
        hint={
          <ul className="flex flex-col gap-1">
            {items.map((item) => (
              <li className="flex items-center gap-1.5" key={item.id}>
                {item.icon}
                {item.label}
              </li>
            ))}
          </ul>
        }
        label={items.map((item) => item.label).join(", ")}
      >
        {items.map((item) => (
          <span className="inline-flex" data-objective={item.id} key={item.id}>
            {item.icon}
          </span>
        ))}
      </HintTrigger>
    )
  }
  return (
    <ul
      className={cn(
        "flex min-w-0 flex-wrap items-center",
        "gap-1.5",
        className
      )}
      data-testid="token-objectives"
    >
      {items.map((item) => (
        <li
          className={cn(
            "flex items-center",
            // The Next token card's objectives read as chips (feedback Dec 10, run tab A).
            large
              ? "gap-1.5 rounded-full border py-1 pr-3 pl-1.5 text-sm"
              : "gap-1 text-xs"
          )}
          data-objective={item.id}
          key={item.id}
        >
          {item.icon}
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  )
}
