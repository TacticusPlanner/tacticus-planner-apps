import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Check } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Badge } from "@workspace/ui/components/badge"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Switch } from "@workspace/ui/components/switch"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

import { UnitGoalBadge } from "@/entities/goal"
import {
  EventUnitChip,
  eventUnitChipData,
  objectiveClearedThrough,
  useObjectiveLabel,
} from "@/entities/legendary-event"
import type { TeamSuggestion } from "@/entities/legendary-event"
import { useAnalyticsActions } from "@/shared/analytics"
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ObjectiveIcon,
  InfoPopover,
  EmptyState,
  SegmentedControl,
} from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"
import { numberFormat } from "@/shared/lib"

import { suggestionReason } from "../model/suggestion-reason"
import type { TeamSuggestionsSource } from "../model/team-suggestions-state"
import {
  MAX_SUGGESTIONS_SHOWN,
  useTeamSuggestions,
} from "../model/use-team-suggestions"

const FIRST_SHOWN = 3

/**
 * Suggest teams (spec: Suggest teams dialog): a dialog on desktop and a bottom sheet on mobile with
 * the Only unlocked and Prefer units with goals toggles, the first three proposals and Show more up
 * to ten. Each proposal lists its members (goal badge, locked styling), its covered objectives, a
 * one-line reason and Use this team, which hands it to `onUseSuggestion`; nothing is saved here.
 * Mount it per opening so the toggles reset when it closes; `open` false hides it while the team
 * editor it handed a proposal to is open.
 */
export function TeamSuggestionsDialog({
  open,
  onClose,
  source,
  goalLines,
  onUseSuggestion,
  footer,
}: {
  open: boolean
  onClose: () => void
  source: TeamSuggestionsSource
  goalLines?: (unitId: string) => readonly string[]
  /** `rank` is the proposal's 1-based position in the list. */
  onUseSuggestion: (suggestion: TeamSuggestion, rank: number) => void
  /** Below the proposals: the lane's link to the 1-click plan. */
  footer?: ReactNode
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const unitName = useUnitName()
  const objectiveLabel = useObjectiveLabel()
  const { captureEvent } = useAnalyticsActions()
  const nameOf = useCallback(
    (unit: { id: string }) => unitName("Character", unit.id),
    [unitName]
  )
  const { state, toggles, setOnlyUnlocked, setPreferGoals } =
    useTeamSuggestions(source, nameOf)
  const [showMore, setShowMore] = useState(false)
  const goalsId = useId()
  const reasonIdPrefix = useId()
  const number = numberFormat(i18n.language)
  const list = new Intl.ListFormat(i18n.language, { type: "conjunction" })
  const objectives = new Map(
    source.lane.unitsRestrictions.map((objective) => [
      objective.index,
      objectiveLabel(objective),
    ])
  )
  const owned =
    source.estimates !== undefined && source.estimates !== "pending"
      ? source.estimates.roster
      : undefined

  // Logged once per opening, when the first proposals are known.
  const logged = useRef(false)
  const readyCount = state.kind === "ready" ? state.suggestions.length : null
  useEffect(() => {
    if (logged.current || readyCount === null) return
    logged.current = true
    captureEvent({
      type: "legendary_event_team_suggestions_opened",
      eventId: source.eventId,
      laneId: source.laneId,
      suggestionCount: readyCount,
    })
  }, [readyCount, captureEvent, source.eventId, source.laneId])

  const suggestions = state.kind === "ready" ? state.suggestions : []
  const shown = suggestions.slice(
    0,
    showMore ? MAX_SUGGESTIONS_SHOWN : FIRST_SHOWN
  )

  return (
    <ResponsiveDialog
      data-testid="team-suggestions"
      onOpenAutoFocus={(event) => {
        // Focus the dialog itself, not its first focusable (the header's info button), which
        // opened "How suggestions are ranked" over the title (LE audit 3, D2).
        event.preventDefault()
        if (event.currentTarget instanceof HTMLElement) {
          event.currentTarget.focus()
        }
      }}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      open={open}
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>
          {t("suggestions.title", { lane: t(`lanes.${source.laneId}`) })}
        </ResponsiveDialogTitle>
        {/* One line, the rest behind the info button (audit D4). */}
        <ResponsiveDialogDescription className="flex items-center gap-1">
          {t("suggestions.descriptionShort")}
          <InfoPopover label={t("suggestions.aboutLabel")}>
            <p>{t("suggestions.description")}</p>
          </InfoPopover>
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody className="gap-3">
        <div
          className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-muted/40 px-3 py-2"
          data-testid="team-suggestions-toggles"
        >
          {/* The Units choice in the leaderboard's words (LE audit 2, X4). */}
          <SegmentedControl
            label={t("masterTable.unitSet.label")}
            onValueChange={(set) => setOnlyUnlocked(set === "unlocked")}
            options={[
              {
                value: "all",
                label: t("masterTable.unitSet.all"),
                testId: "team-suggestions-units-all",
              },
              {
                value: "unlocked",
                label: t("masterTable.unitSet.unlocked"),
                testId: "team-suggestions-only-unlocked",
              },
            ]}
            testId="team-suggestions-unit-set"
            value={toggles.onlyUnlocked ? "unlocked" : "all"}
          />
          <label
            className="flex items-center gap-2 text-sm pointer-coarse:min-h-12"
            htmlFor={goalsId}
          >
            <Switch
              checked={toggles.preferGoals}
              data-testid="team-suggestions-prefer-goals"
              id={goalsId}
              onCheckedChange={setPreferGoals}
            />
            {t("suggestions.preferGoals")}
          </label>
        </div>

        {state.kind === "loading" ? (
          <div data-testid="team-suggestions-loading">
            <span className="sr-only">{t("suggestions.loading")}</span>
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ) : null}
        {state.kind === "needsEstimates" ? (
          <p
            className="text-sm text-muted-foreground"
            data-testid="team-suggestions-needs-estimates"
          >
            {t("suggestions.needsEstimates")}
          </p>
        ) : null}
        {state.kind === "ready" && suggestions.length === 0 ? (
          // A titled empty state, not a bare line (ui-style-guide rule 3; LE audit 3, D2).
          <EmptyState
            description={t("suggestions.empty")}
            testId="team-suggestions-empty"
            title={t("suggestions.emptyTitle")}
          />
        ) : null}

        {shown.length > 0 ? (
          <ol
            className="flex flex-col gap-3"
            data-testid="team-suggestion-list"
          >
            {shown.map((suggestion, index) => {
              // An objective cleared in every battle the proposal reaches earns nothing: it keeps
              // its chip with the cleared mark and leaves the reason line (spec: suggestions do
              // not rely on objectives already cleared).
              const covered = suggestion.coveredObjectiveIndexes.flatMap(
                (objectiveIndex) => {
                  const label = objectives.get(objectiveIndex)
                  return label
                    ? [
                        {
                          objectiveIndex,
                          ...label,
                          cleared: objectiveClearedThrough(
                            source.model,
                            source.progress,
                            objectiveIndex,
                            suggestion.depth
                          ),
                        },
                      ]
                    : []
                }
              )
              const scoring = covered.filter((objective) => !objective.cleared)
              return (
                <li
                  aria-label={t("suggestions.rank", { rank: index + 1 })}
                  className="flex min-w-0 flex-col gap-2 rounded-xl border p-3"
                  data-no-gain={
                    suggestion.gainPoints <= 0 && suggestion.tokensSaved <= 0
                      ? "true"
                      : undefined
                  }
                  data-testid="team-suggestion"
                  key={suggestion.memberUnitIds.join("|")}
                >
                  <ul className="flex flex-wrap gap-2">
                    {[
                      ...suggestion.memberUnitIds,
                      ...(suggestion.reserveUnitId
                        ? [suggestion.reserveUnitId]
                        : []),
                    ].map((unitId) => {
                      const locked = owned ? !owned.has(unitId) : false
                      const reserve = unitId === suggestion.reserveUnitId
                      return (
                        <li
                          className="flex items-center gap-1"
                          data-locked={locked ? "true" : undefined}
                          data-reserve={reserve ? "true" : undefined}
                          data-testid={
                            reserve
                              ? "team-suggestion-reserve"
                              : "team-suggestion-member"
                          }
                          data-unit={unitId}
                          key={unitId}
                        >
                          <EventUnitChip
                            className={cn(reserve && "border-dashed")}
                            unit={eventUnitChipData(unitId, owned)}
                          />
                          {reserve ? (
                            <span className="text-xs text-muted-foreground">
                              {t("teams.reserve")}
                            </span>
                          ) : null}
                          <UnitGoalBadge
                            className="size-4"
                            label={t("goalBadge.label")}
                            lines={goalLines?.(unitId) ?? []}
                          />
                        </li>
                      )
                    })}
                  </ul>
                  <ul className="flex flex-wrap gap-1.5">
                    {covered.map(({ objectiveIndex, label, icon, cleared }) => {
                      const chip = (
                        <Badge
                          asChild
                          className={cn(cleared && "text-muted-foreground")}
                          variant="outline"
                        >
                          <li
                            data-cleared={cleared ? "true" : undefined}
                            data-index={objectiveIndex}
                            data-testid="team-suggestion-objective"
                          >
                            <ObjectiveIcon
                              className="size-icon-sm"
                              icon={icon}
                              muted={cleared}
                            />
                            {label}
                            {cleared ? (
                              <>
                                <Check
                                  aria-hidden
                                  className="size-icon-sm shrink-0"
                                />
                                <span className="sr-only">
                                  {t("teams.clearedThrough", {
                                    battle: suggestion.depth,
                                  })}
                                </span>
                              </>
                            ) : null}
                          </li>
                        </Badge>
                      )
                      if (!cleared)
                        return <Fragment key={objectiveIndex}>{chip}</Fragment>
                      return (
                        <Tooltip key={objectiveIndex}>
                          <TooltipTrigger asChild>{chip}</TooltipTrigger>
                          <TooltipContent>
                            {t("teams.clearedThrough", {
                              battle: suggestion.depth,
                            })}
                          </TooltipContent>
                        </Tooltip>
                      )
                    })}
                  </ul>
                  <p
                    className="text-sm text-muted-foreground"
                    data-testid="team-suggestion-reason"
                    id={`${reasonIdPrefix}-${index}`}
                  >
                    {suggestionReason(suggestion, {
                      t,
                      objectives: list.format(
                        scoring.map((objective) => objective.label)
                      ),
                      hasObjectives: scoring.length > 0,
                      points: number.format(suggestion.gainPoints),
                    })}
                  </p>
                  <Button
                    aria-describedby={`${reasonIdPrefix}-${index}`}
                    className="w-full md:w-auto md:self-end pointer-coarse:min-h-12"
                    data-testid="team-suggestion-use"
                    onClick={() => onUseSuggestion(suggestion, index + 1)}
                    size="sm"
                    // Outline: a list of suggestions has no single primary action (audit D4).
                    variant="outline"
                  >
                    {t("suggestions.use")}
                  </Button>
                </li>
              )
            })}
          </ol>
        ) : null}
        {!showMore && suggestions.length > FIRST_SHOWN ? (
          <Button
            className="self-start"
            data-testid="team-suggestions-show-more"
            onClick={() => setShowMore(true)}
            size="sm"
            variant="outline"
          >
            {t("suggestions.showMore")}
          </Button>
        ) : null}
        {footer}
      </ResponsiveDialogBody>
    </ResponsiveDialog>
  )
}
