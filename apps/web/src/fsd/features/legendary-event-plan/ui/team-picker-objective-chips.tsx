import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { useObjectiveLabel } from "@/entities/legendary-event"
import { ObjectiveIcon } from "@/shared/ui"
import type { LegendaryEventLane } from "@/entities/legendary-event"
import { numberFormat } from "@/shared/lib"

/**
 * The picker's objective chips (design D1): the lane's objectives as multi-select toggles with
 * their icon, label, score and how many listed units satisfy each. Selecting chips only reorders
 * and dims the grid; it never hides a unit.
 */
export function TeamPickerObjectiveChips({
  objectives,
  selected,
  counts,
  onToggle,
}: {
  /** The lane's objectives, in catalog `index` order. */
  objectives: readonly LegendaryEventLane["unitsRestrictions"][number][]
  selected: readonly number[]
  /** Per objective index, the listed units satisfying it. */
  counts: ReadonlyMap<number, number>
  onToggle: (index: number) => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const number = numberFormat(i18n.language)
  return (
    <div
      aria-label={t("teams.picker.objectives")}
      // One row that scrolls sideways when it doesn't fit, on phones and desktop alike, so the unit
      // list starts higher (audit D1; feedback Dec 10: objectives in one row on desktop too).
      className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
      data-testid="team-picker-objectives"
      role="group"
    >
      {objectives.map((objective) => {
        const { label, icon } = objectiveLabel(objective)
        const isSelected = selected.includes(objective.index)
        const count = counts.get(objective.index) ?? 0
        return (
          <Pressable
            aria-label={t("teams.picker.objectiveChip", {
              objective: label,
              count,
            })}
            // Picking several, so each item is a checkbox (ui-style-guide rule 3).
            role="checkbox"
            aria-checked={isSelected}
            className={cn(
              "flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-1.5 text-xs whitespace-nowrap pointer-fine:min-h-8",
              isSelected
                ? "border-primary bg-primary/20 text-foreground ring-1 ring-primary"
                : "bg-transparent text-muted-foreground hover:text-foreground"
            )}
            data-count={count}
            data-index={objective.index}
            data-testid="team-picker-objective-chip"
            key={objective.index}
            onClick={() => onToggle(objective.index)}
          >
            <ObjectiveIcon icon={icon} />
            <span>{label}</span>
            <span className="font-semibold tabular-nums">
              {number.format(objective.points)}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "rounded-full px-1.5 tabular-nums",
                isSelected
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              )}
              data-testid="team-picker-objective-count"
            >
              {number.format(count)}
            </span>
          </Pressable>
        )
      })}
    </div>
  )
}
