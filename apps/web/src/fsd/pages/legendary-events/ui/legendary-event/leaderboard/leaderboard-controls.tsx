import { useId } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { ClipboardCopy } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { Label } from "@workspace/ui/components/label"
import { Spinner } from "@workspace/ui/components/spinner"
import { Switch } from "@workspace/ui/components/switch"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"

import {
  FILTER_CHIP_CLASS_NAME,
  FiltersControl,
  ObjectiveIcon,
  SearchField,
  SegmentedControl,
} from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import type {
  LeaderboardControlsState,
  LeaderboardGoalsViewModel,
} from "../../../model/legendary-event/legendary-event-page.view-model"
import type { ObjectiveChipGroup } from "../../../model/legendary-event/leaderboard/leaderboard.view-model"
import {
  clearLeaderboardFilters,
  leaderboardActiveFilterCount,
} from "../../../model/legendary-event/leaderboard/leaderboard-filters"

/**
 * The one controls bar shared by the lane and Overview leaderboards (design D7): a name search
 * first (matched like the Master table's, not counted as a filter), then the Master table's
 * "Units: All / Unlocked / In teams" (Unlocked needs a synced roster, In teams the plan) and
 * "Points: Remaining / All", "Goals Preview" (disabled while
 * goals load, failed or none target the event's units) and the objective multi-select
 * chips, one group per lane with a lane heading when there are several (design D2 of the Overview
 * refinement). The switches and chips sit in the shared Filters panel (`FiltersControl`: a dialog
 * on desktop, a sheet on mobile) behind a Filters button that counts the active filters; `leading` (the
 * Overview's lane picker) sits before it. The notes for an unsynced roster and an unavailable
 * progress read sit beneath it. "Copy as CSV" ends the row, copying the rows as shown; it is
 * disabled while there are none (`onCopyCsv` absent).
 */
export function LeaderboardControls({
  state,
  groups,
  rosterAvailable,
  progressAvailable,
  goals,
  leading,
  onCopyCsv,
}: {
  state: LeaderboardControlsState
  goals: LeaderboardGoalsViewModel
  groups: readonly ObjectiveChipGroup[]
  rosterAvailable: boolean
  progressAvailable: boolean
  leading?: ReactNode
  onCopyCsv?: () => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const teamsAvailable = state.teamUnitIds !== undefined
  // One Units choice over the two stored flags; In teams wins if both were ever set.
  const unitSet =
    teamsAvailable && state.onlyInTeams
      ? "inTeams"
      : rosterAvailable && state.onlyUnlocked
        ? "unlocked"
        : "all"
  const previewId = useId()
  const previewHintId = useId()
  const previewReady = goals.availability === "ready"
  const labelled = groups.length > 1
  const active = leaderboardActiveFilterCount(state, rosterAvailable)
  const selectedIn = (group: ObjectiveChipGroup) =>
    group.chips
      .map((chip) => chip.key)
      .filter((key) => state.selectedObjectives.has(key))
  // A group's change carries only its own keys; the other groups' selections are kept, and a key
  // shared between lanes follows the group that changed it.
  const changeGroup = (group: ObjectiveChipGroup, keys: string[]) => {
    const next = new Set(state.selectedObjectives)
    for (const chip of group.chips) next.delete(chip.key)
    for (const key of keys) next.add(key)
    state.onSelectedObjectivesChange(next)
  }

  return (
    <div
      className="flex min-w-0 flex-col gap-2"
      data-testid="leaderboard-controls"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <SearchField
          label={t("leaderboard.search")}
          onChange={state.onQueryChange}
          testId="leaderboard-search"
          value={state.query}
        />
        {leading}
        <FiltersControl
          count={active}
          onClear={() => clearLeaderboardFilters(state)}
          size="form"
          testId="leaderboard-filters"
        >
          <div className="flex min-w-0 flex-col gap-3">
            {/* The same Units and Points choices, in the same words, as the Master table (LE
                audit 2, X4). */}
            <SegmentedControl
              label={t("masterTable.unitSet.label")}
              onValueChange={(set) => {
                state.onOnlyUnlockedChange(set === "unlocked")
                state.onOnlyInTeamsChange(set === "inTeams")
              }}
              options={[
                {
                  value: "all",
                  label: t("masterTable.unitSet.all"),
                  testId: "leaderboard-units-all",
                },
                {
                  value: "unlocked",
                  label: t("masterTable.unitSet.unlocked"),
                  testId: "leaderboard-only-unlocked",
                  disabledReason: rosterAvailable
                    ? undefined
                    : t("masterTable.unitSet.noRoster"),
                },
                {
                  value: "inTeams",
                  label: t("masterTable.unitSet.inTeams"),
                  testId: "leaderboard-only-in-teams",
                  disabledReason: teamsAvailable
                    ? undefined
                    : t("masterTable.unitSet.teamsUnavailable"),
                },
              ]}
              testId="leaderboard-unit-set"
              value={unitSet}
            />
            <SegmentedControl
              label={t("masterTable.points.label")}
              onValueChange={(mode) =>
                state.onDeductScoredChange(mode === "remaining")
              }
              options={[
                {
                  value: "remaining",
                  label: t("masterTable.points.remaining"),
                  testId: "leaderboard-deduct-scored",
                },
                {
                  value: "all",
                  label: t("masterTable.points.all"),
                  testId: "leaderboard-points-all",
                },
              ]}
              testId="leaderboard-points-mode"
              value={state.deductScored ? "remaining" : "all"}
            />
            <div className="flex min-h-11 items-center gap-2 md:min-h-0">
              <Switch
                aria-describedby={previewHintId}
                checked={previewReady && goals.previewEnabled}
                data-testid="leaderboard-goals-preview"
                disabled={!previewReady}
                id={previewId}
                onCheckedChange={goals.onPreviewChange}
              />
              <Label htmlFor={previewId}>{t("goalsPreview.switch")}</Label>
              <span
                className="flex items-center gap-1 text-xs text-muted-foreground"
                data-testid="leaderboard-goals-preview-hint"
                id={previewHintId}
              >
                {goals.availability === "loading" ? (
                  <>
                    <Spinner aria-hidden className="size-icon-sm" />
                    <span className="sr-only">{t("goalsPreview.loading")}</span>
                  </>
                ) : null}
                {goals.availability === "failed"
                  ? t("goalsPreview.unavailable")
                  : null}
                {goals.availability === "noRoster"
                  ? t("goalsPreview.noRoster")
                  : null}
                {goals.availability === "noGoals"
                  ? t("goalsPreview.noGoals")
                  : null}
                {previewReady ? (
                  <span className="sr-only">{t("goalsPreview.hint")}</span>
                ) : null}
              </span>
            </div>
          </div>
          {groups.map((group) => {
            const lane = t(`lanes.${group.laneId}`)
            return (
              <div
                className="flex min-w-0 flex-col gap-1"
                data-lane={group.laneId}
                data-testid="leaderboard-objective-group"
                key={group.laneId}
              >
                {labelled ? (
                  <span
                    className="text-sm font-medium"
                    data-testid="leaderboard-objective-group-label"
                  >
                    {t("leaderboard.laneObjectives", { lane })}
                  </span>
                ) : null}
                <ToggleGroup
                  aria-label={
                    labelled
                      ? t("leaderboard.laneObjectiveFilter", { lane })
                      : t("leaderboard.objectiveFilter")
                  }
                  className="flex-wrap"
                  data-testid="leaderboard-objective-filter"
                  onValueChange={(keys) => changeGroup(group, keys)}
                  size="sm"
                  spacing={1}
                  type="multiple"
                  value={selectedIn(group)}
                  variant="outline"
                >
                  {group.chips.map((chip) => (
                    <ToggleGroupItem
                      className={FILTER_CHIP_CLASS_NAME}
                      data-objective={chip.key}
                      data-testid="leaderboard-objective-chip"
                      key={chip.key}
                      value={chip.key}
                    >
                      <ObjectiveIcon icon={chip.icon} />
                      {chip.label}
                      {chip.count ? (
                        <span
                          className="text-xs text-muted-foreground tabular-nums"
                          data-testid="leaderboard-objective-count"
                        >
                          {t("leaderboard.objectiveCount", {
                            cleared: number.format(chip.count.cleared),
                            total: number.format(chip.count.total),
                          })}
                        </span>
                      ) : null}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
            )
          })}
        </FiltersControl>
        <CopyCsvButton onCopy={onCopyCsv} />
      </div>
      {rosterAvailable ? null : (
        <p
          className="text-sm text-muted-foreground"
          data-testid="leaderboard-roster-not-synced"
        >
          {t("leaderboard.rosterNotSynced")}
        </p>
      )}
      {progressAvailable ? null : (
        <p
          className="text-sm text-muted-foreground"
          data-testid="leaderboard-progress-unavailable"
        >
          {t("leaderboard.progressUnavailable")}
        </p>
      )}
    </div>
  )
}

/** "Copy as CSV" at the end of the controls row: labelled on desktop, an icon button named by its
 *  tooltip on phones so the row doesn't wrap. Disabled while there are no rows (`onCopy` absent). */
function CopyCsvButton({ onCopy }: { onCopy?: () => void }) {
  const { t } = useTranslation("legendaryEvents")
  const isMobile = useIsMobile()
  const label = t("leaderboard.csv.copy")
  return isMobile ? (
    <IconButton
      className="ml-auto"
      data-testid="leaderboard-copy-csv"
      disabled={!onCopy}
      label={label}
      onClick={onCopy}
      size="icon-lg"
      variant="outline"
    >
      <ClipboardCopy />
    </IconButton>
  ) : (
    <Button
      className="ml-auto"
      data-testid="leaderboard-copy-csv"
      disabled={!onCopy}
      onClick={onCopy}
      variant="outline"
    >
      <ClipboardCopy data-icon="inline-start" />
      {label}
    </Button>
  )
}
