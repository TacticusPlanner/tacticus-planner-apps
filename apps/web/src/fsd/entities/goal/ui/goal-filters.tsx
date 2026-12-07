import { useId } from "react"
import { useTranslation } from "react-i18next"
import { ArrowDownUp } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import {
  EntityIcon,
  GroupByControl,
  ToolbarField,
  useViewPlacement,
} from "@/shared/ui"

import { goalTypeIcon } from "../model/goal-type-icon"
import { GOAL_TYPE_VALUES } from "../model/types"
import type { GoalKind } from "../model/types"

export type GoalTypeFilterValue = "all" | GoalKind
/** Groups come out in the order of their first goal under the current Sort. */
export type GoalGroupValue = "none" | "unit" | "type"

const DEFAULT_GROUP_OPTIONS: readonly GoalGroupValue[] = [
  "none",
  "unit",
  "type",
]

/** `priority`: the account-wide priority order (the only order goals can be dragged in).
 *  `finishDate`: the estimated finish date in that plan, soonest first; goals without one last.
 *  `duration` ("Quickest to finish"): the days of raids a goal needs once it starts getting energy,
 *  shortest first; goals without raids last.
 *  `progress` ("Closest to done"): the progress percentage the goal shows, highest first; reached
 *  goals and goals without a percentage last. */
export type GoalSortValue = "priority" | "finishDate" | "duration" | "progress"

const GOAL_SORT_VALUES: readonly GoalSortValue[] = [
  "priority",
  "finishDate",
  "duration",
  "progress",
]

/**
 * The Goals page's Type filter, a Find-slot select (goals-navigation spec, Decision 1). Filter
 * *application* to a page's own row data stays with that page (`GoalRow` is page-local); this
 * component only owns the controlled UI for choosing the value.
 */
export function GoalFilters({
  goalType,
  onGoalTypeChange,
}: {
  goalType: GoalTypeFilterValue
  onGoalTypeChange: (value: GoalTypeFilterValue) => void
}) {
  const { t } = useTranslation()

  const goalTypeLabel =
    goalType === "all"
      ? t("goals.filters.allTypes")
      : t(`goals.create.goalTypes.${goalType}`)

  // Each type leads with its game icon, which the trigger repeats beside the chosen one.
  // The trigger shows the chosen type on every viewport (no icon-only select: ui-style-guide rule
  // 3). Its name stays the stable purpose ("Goal type filter") and the value is also said through
  // `aria-describedby`. The list is positioned against the trigger (`position="popper"`).
  return (
    <Select
      onValueChange={(value) => onGoalTypeChange(value as GoalTypeFilterValue)}
      value={goalType}
    >
      <SelectTrigger
        aria-describedby="goals-type-filter-value"
        aria-label={t("goals.filters.typeFilterLabel")}
        data-testid="goals-type-filter"
      >
        <SelectValue />
        <span className="sr-only" id="goals-type-filter-value">
          {goalTypeLabel}
        </span>
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectItem value="all">{t("goals.filters.allTypes")}</SelectItem>
        {GOAL_TYPE_VALUES.map((type) => (
          <SelectItem key={type} value={type}>
            <EntityIcon alt="" size="icon" src={goalTypeIcon(type)} />
            {t(`goals.create.goalTypes.${type}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Group by for a goal list: the shared labelled segmented control in the page toolbar's View slot
 * (ui-style-guide rule 3). `groupOptions` limits the choices (default: all three).
 */
export function GoalGroupBy({
  group,
  onGroupChange,
  groupOptions = DEFAULT_GROUP_OPTIONS,
}: {
  group: GoalGroupValue
  onGroupChange: (value: GoalGroupValue) => void
  groupOptions?: readonly GoalGroupValue[]
}) {
  const { t } = useTranslation()
  return (
    <GroupByControl
      onValueChange={onGroupChange}
      options={groupOptions.map((value) => ({
        value,
        label: t(`goals.filters.groupOptions.${value}`),
        testId: `goals-group-by-${value}`,
      }))}
      testId="goals-group-by"
      value={group}
    />
  )
}

/**
 * Sort for the Goals list: a labelled select in the View slot (ui-style-guide rule 3: four orders
 * with long names don't fit a segmented button, least of all in the phone's View sheet).
 */
export function GoalSort({
  sort,
  onSortChange,
}: {
  sort: GoalSortValue
  onSortChange: (value: GoalSortValue) => void
}) {
  const { t } = useTranslation()
  const labelId = useId()
  const inSheet = useViewPlacement() === "sheet"
  return (
    <ToolbarField label={t("goals.filters.sort")} labelId={labelId}>
      <Select
        onValueChange={(value) => onSortChange(value as GoalSortValue)}
        value={sort}
      >
        <SelectTrigger
          aria-labelledby={labelId}
          className={inSheet ? "w-full" : undefined}
          data-testid="goals-sort"
        >
          <ArrowDownUp />
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {GOAL_SORT_VALUES.map((value) => (
            <SelectItem
              data-testid={`goals-sort-${value}`}
              key={value}
              value={value}
            >
              {t(`goals.filters.sortOptions.${value}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </ToolbarField>
  )
}
