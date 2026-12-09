import { useTranslation } from "react-i18next"
import { ChevronDown } from "lucide-react"
import { Pressable } from "@workspace/ui/components/pressable"

import { GoalTargetBadge, UnitIcon } from "@/features/daily-raids"
import type { DailyRaidGoalViewModel } from "@/features/daily-raids"
import { numberFormat } from "@/shared/lib"
import { DetailsOverlay } from "@/shared/ui"

/**
 * "N goals" for a quest drop: a chip that opens the goals needing it, in priority order, each with
 * its unit and target (rank, stars or the goal's label), so a row names no units inline. The list
 * is a popover on desktop and a bottom sheet on phones (ui-style-guide rule 8).
 */
export function QuestGoalsChip({
  goals,
  name,
}: {
  goals: readonly DailyRaidGoalViewModel[]
  /** The drop's name, for the overlay title. */
  name: string
}) {
  const { t, i18n } = useTranslation("quest")
  if (goals.length === 0) return null
  const count = t("goalDrops.goals", {
    count: goals.length,
    formatted: numberFormat(i18n.language).format(goals.length),
  })
  return (
    <DetailsOverlay
      testId="quest-goals-popover"
      title={name}
      trigger={
        <Pressable
          aria-label={t("goalDrops.goalsLabel", { count: goals.length, name })}
          className="inline-flex min-h-8 items-center gap-0.5 rounded-full border px-2 text-xs font-medium pointer-coarse:min-h-12"
          data-testid="quest-goals-chip"
        >
          {count}
          <ChevronDown
            aria-hidden
            className="size-icon-sm text-muted-foreground"
          />
        </Pressable>
      }
    >
      <ul className="grid gap-1.5">
        {goals.map((goal) => (
          <li
            className="flex items-center gap-2 text-sm"
            data-testid="quest-goals-popover-goal"
            key={goal.goalId}
          >
            <UnitIcon goal={goal} />
            <span className="min-w-0 flex-1 truncate">{goal.unitLabel}</span>
            <GoalTargetBadge goal={goal} />
          </li>
        ))}
      </ul>
    </DetailsOverlay>
  )
}
