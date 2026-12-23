import { useId } from "react"
import { useTranslation } from "react-i18next"
import { CalendarRange } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import { SEASON_FIT_MODES } from "@/features/goal-planning"
import { EventPortrait } from "@/features/project-management"
import { ToolbarField, useViewPlacement } from "@/shared/ui"
import type {
  NextEventFit,
  SeasonFitMode,
  SeasonFitState,
} from "@/features/goal-planning"

import type { TargetedFitChoice } from "../../model/goals-board/targeted-fit-choice"

/**
 * The Goals toolbar's Season fit select (goal-season-fit spec), in the View slot: labelled "Season
 * fit" outside the trigger, and showing its value on every viewport (full width in the mobile View
 * sheet). A mode the catalog has no dates for is disabled with the reason; while the catalog loads
 * every mode is disabled. The Legendary Event option names the event it measures once its next run is
 * announced (`nextEventName`), with its portrait. In a project scope with a target, `projectDeadline` adds that project's
 * deadline as the first option (project-deadline-fit).
 */
export function SeasonFitSelect<Value extends TargetedFitChoice>({
  value,
  onValueChange,
  state,
  nextEvent,
  nextEventName,
  projectDeadline = false,
}: {
  value: Value
  onValueChange: (value: Value) => void
  state: SeasonFitState
  nextEvent: NextEventFit
  /** The next announced run's event, null when there is none. */
  nextEventName: string | null
  projectDeadline?: boolean
}) {
  const { t } = useTranslation()
  const labelId = useId()
  const inSheet = useViewPlacement() === "sheet"
  const optionLabel = (mode: TargetedFitChoice) =>
    mode === "legendaryEvent" && nextEventName !== null
      ? t("goals.seasonFit.nextEvent", { name: nextEventName })
      : t(`goals.seasonFit.options.${mode}`)
  /** Null when the mode can be chosen, otherwise the reason it can't ("" while the catalog loads). */
  const unavailableReason = (mode: SeasonFitMode): string | null => {
    if (mode === "off") return null
    if (mode === "legendaryEvent") {
      if (nextEvent.run) return null
      return nextEvent.status === "ready"
        ? t("goals.seasonFit.unavailableEvent")
        : ""
    }
    if (state.status !== "ready") return ""
    return state.available[mode] ? null : t("goals.seasonFit.unavailable")
  }

  return (
    <ToolbarField label={t("goals.seasonFit.label")} labelId={labelId}>
      <Select
        onValueChange={(next) => onValueChange(next as Value)}
        value={value}
      >
        <SelectTrigger
          aria-labelledby={labelId}
          className={inSheet ? "w-full" : undefined}
          data-testid="goals-season-fit"
        >
          <CalendarRange />
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {projectDeadline ? (
            <SelectItem value="projectDeadline">
              {optionLabel("projectDeadline")}
            </SelectItem>
          ) : null}
          {SEASON_FIT_MODES.map((mode) => {
            const reason = unavailableReason(mode)
            return (
              <SelectItem disabled={reason !== null} key={mode} value={mode}>
                {mode === "legendaryEvent" && nextEvent.run ? (
                  <EventPortrait eventId={nextEvent.run.eventId} />
                ) : null}
                {optionLabel(mode)}
                {reason ? (
                  <span className="text-xs text-muted-foreground">
                    {reason}
                  </span>
                ) : null}
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>
    </ToolbarField>
  )
}
