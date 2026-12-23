import { useDeferredValue, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { ArrowUp, Pencil, Plus, Undo2, Users, X } from "lucide-react"
import { Link } from "react-router"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import { cn } from "@workspace/ui/lib/utils"

import {
  EventUnitChip,
  eventUnitChipData,
  teamClearEstimate,
  unitClearEstimate,
  useObjectiveLabel,
} from "@/entities/legendary-event"
import { CountBadge, EmptyState, HintTrigger, ObjectiveIcon } from "@/shared/ui"
import type {
  LegendaryEventLaneId,
  LegendaryEventRun,
  LegendaryEventTeam,
} from "@/entities/legendary-event"
import { TeamEditorDialog } from "@/features/legendary-event-plan"
import type { PickerEstimates } from "@/features/legendary-event-plan"
import { numberFormat, storedPreference, writePreference } from "@/shared/lib"

import {
  objectivesAddedBySameUnits,
  teamSwaps,
} from "../../model/plan-wizard/plan-evaluator"
import type { TeamSwap } from "../../model/plan-wizard/plan-evaluator"
import {
  PLAN_LANE_IDS,
  planLaneConfig,
} from "../../model/plan-wizard/plan-inputs"
import {
  memberKey,
  syncedDepthBelowPlan,
} from "../../model/plan-wizard/plan-teams"
import type { DraftTeam } from "../../model/plan-wizard/plan-teams"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import { laneGap } from "../../model/plan-wizard/lane-gap"

/** The team editor's view of a draft team: the depth the user set shows as the run's manual depth. */
const asStoredTeam = (
  team: DraftTeam,
  run: LegendaryEventRun
): LegendaryEventTeam => ({
  id: team.storedId ?? team.key,
  laneId: team.laneId,
  name: team.name,
  sortOrder: 0,
  memberUnitIds: team.memberUnitIds,
  reserveUnitId: team.reserveUnitId,
  objectiveIndexes: team.objectiveIndexes,
  runDepths:
    team.depthOverride == null
      ? []
      : [
          {
            run,
            expectedBattleClears: team.depthOverride,
            expectedBattleClearsSource: "manual",
            recordedAt: "",
          },
        ],
})

/**
 * Step 3 (spec: teams step undoes, edits and adds teams): Keep my teams or Replace my teams with
 * their counts, then each lane's teams with their depth per run. Removing a team lets the next best
 * suggestion take its place; a removed team stays listed, struck through, with Undo, and Restore
 * all brings every one back. Edit and Add a team open the team editor on the draft. A kept team of
 * the user's that a generated one beats offers a swap (accepting removes it; Keep hides the offer).
 * One lane at a time until 1024px, then all three under each other, with a team's units side by side.
 */
export function TeamsStep({
  draft,
  lane,
  onLaneChange,
}: {
  draft: PlanDraft
  lane: LegendaryEventLaneId
  onLaneChange: (laneId: LegendaryEventLaneId) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const [editor, setEditor] = useState<{
    laneId: LegendaryEventLaneId
    team: DraftTeam | null
    opening: number
  } | null>(null)
  const { adjustments, evaluation, planEconomy, inputs } = draft
  // Swap offers regenerate a lane per kept team: computed at deferred priority.
  const deferred = useDeferredValue(evaluation)
  const swaps = useMemo(
    () =>
      new Map(
        teamSwaps(
          inputs,
          planEconomy,
          adjustments,
          deferred,
          draft.horizon
        ).map((swap) => [swap.teamKey, swap])
      ),
    [inputs, planEconomy, adjustments, deferred, draft.horizon]
  )
  const storedCount = inputs.plan.teams.filter(
    (team) => team.memberUnitIds.length > 0
  ).length
  const generatedCount = evaluation.teams.filter(
    (team) => team.storedId === null
  ).length
  const removed = [...draft.removedTeams.values()]
  const editorLane = editor
    ? inputs.lanes.find((entry) => entry.laneId === editor.laneId)
    : undefined
  const firstRun = draft.runs[0] ?? 1
  const runRoster = evaluation.rosters.get(firstRun)
  const editorRoster = useMemo(
    () => [...(runRoster?.values() ?? [])],
    [runRoster]
  )
  // The editor estimates on the first run's planned roster, as the team rows do, so its depth
  // and the picker's clears and Power sort match what the step shows.
  const battlePowers = editorLane?.battlePowers ?? []
  const editorConfig = editorLane
    ? planLaneConfig(editorLane, inputs)
    : inputs.config
  const estimateRoster = battlePowers.length > 0 ? runRoster : undefined
  const estimateTeam = estimateRoster
    ? (memberUnitIds: readonly string[]) =>
        teamClearEstimate(
          memberUnitIds,
          battlePowers,
          estimateRoster,
          editorConfig
        )
    : undefined
  const pickerEstimates: PickerEstimates | undefined = estimateRoster && {
    clearsOf: (unitId) =>
      unitClearEstimate(unitId, battlePowers, estimateRoster, editorConfig)
        ?.depth ?? null,
    config: editorConfig,
  }

  return (
    <section className="flex flex-col gap-4" data-testid="plan-wizard-teams">
      <h2 className="text-lg font-semibold">{t("planWizard.steps.teams")}</h2>
      {storedCount > 0 ? (
        <ToggleGroup
          aria-label={t("planWizard.teams.modeLabel")}
          className="max-w-full"
          onValueChange={(next) => {
            // Radix emits "" when the pressed option is pressed again; one is always picked.
            if (next !== "")
              draft.adjustTeams((current) => ({
                ...current,
                replace: next === "replace",
              }))
          }}
          type="single"
          value={adjustments.replace ? "replace" : "keep"}
        >
          {(["keep", "replace"] as const).map((mode) => (
            <ToggleGroupItem
              // Wraps instead of overflowing a phone-width page (longer in de/es/fr).
              className="h-auto min-h-8 min-w-0 shrink px-3 whitespace-normal"
              data-testid={`plan-wizard-teams-${mode}`}
              key={mode}
              value={mode}
            >
              {/* The count as a badge, not in parentheses (audit W11). */}
              {mode === "replace"
                ? t("planWizard.teams.replace", { count: generatedCount })
                : t("planWizard.teams.keep", { count: storedCount })}
              <CountBadge
                count={mode === "replace" ? generatedCount : storedCount}
                showZero
              />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : null}
      {removed.length > 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          {t("planWizard.teams.removed", { count: removed.length })}
          <Button
            className="h-auto px-0"
            data-testid="plan-wizard-teams-restore-all"
            onClick={draft.restoreAll}
            variant="link"
          >
            {t("planWizard.teams.restoreAll")}
          </Button>
        </p>
      ) : null}
      {/* The event page's lane control (audit X1, W5): one lane at a time until the lanes sit
          side by side, at one breakpoint. */}
      <ToggleGroup
        aria-label={t("planWizard.teams.lanesLabel")}
        className="sticky top-(--mobile-sticky-top) z-10 w-full bg-background lg:hidden"
        data-testid="plan-wizard-lane-picker"
        onValueChange={(next) => {
          if (next) onLaneChange(next as LegendaryEventLaneId)
        }}
        spacing={0}
        type="single"
        value={lane}
        variant="outline"
      >
        {PLAN_LANE_IDS.map((laneId) => (
          <ToggleGroupItem className="flex-1 px-3" key={laneId} value={laneId}>
            {t(`lanes.${laneId}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="flex flex-col gap-6">
        {PLAN_LANE_IDS.map((laneId) => {
          const teams = evaluation.teams.filter(
            (team) => team.laneId === laneId
          )
          const laneRemoved = removed.filter(
            (entry) => entry.team.laneId === laneId
          )
          const battles =
            inputs.lanes.find((entry) => entry.laneId === laneId)?.lane
              .battleIds.length ?? 0
          return (
            <section
              aria-label={t(`lanes.${laneId}`)}
              className={cn(
                "min-w-0 flex-col gap-2",
                lane === laneId ? "flex" : "hidden lg:flex"
              )}
              data-lane={laneId}
              data-testid="plan-wizard-lane"
              id={`plan-wizard-lane-${laneId}`}
              key={laneId}
            >
              <h3 className="hidden font-semibold lg:block">
                {t(`lanes.${laneId}`)}
              </h3>
              {teams.length === 0 ? (
                <EmptyLane
                  draft={draft}
                  laneId={laneId}
                  removed={laneRemoved.length > 0}
                />
              ) : (
                // As many columns as keep a team's five units side by side with their names whole.
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,28rem),1fr))] gap-2">
                  {teams.map((team) => (
                    <TeamRow
                      battles={battles}
                      draft={draft}
                      key={team.key}
                      onEdit={() =>
                        setEditor({
                          laneId,
                          team,
                          opening: Date.now(),
                        })
                      }
                      onRemove={() => draft.removeTeam(team)}
                      swap={
                        draft.skippedSwaps.has(team.key)
                          ? undefined
                          : swaps.get(team.key)
                      }
                      team={team}
                    />
                  ))}
                </ul>
              )}
              {laneRemoved.length > 0 ? (
                <ul className="flex flex-col gap-1.5">
                  {laneRemoved.map((entry) => (
                    <li
                      className="flex items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-sm text-muted-foreground"
                      data-testid="plan-wizard-removed-team"
                      key={entry.team.key}
                    >
                      <span className="min-w-0 flex-1 truncate line-through">
                        {entry.name}
                      </span>
                      <Button
                        data-testid="plan-wizard-team-undo"
                        onClick={() => draft.undoRemove(entry.team.key)}
                        size="sm"
                        variant="ghost"
                      >
                        <Undo2 aria-hidden="true" />
                        {t("planWizard.teams.undo")}
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <Button
                className="w-fit"
                data-testid="plan-wizard-team-add"
                onClick={() =>
                  setEditor({ laneId, team: null, opening: Date.now() })
                }
                size="sm"
                variant="outline"
              >
                <Plus aria-hidden="true" />
                {t("planWizard.teams.add")}
              </Button>
            </section>
          )
        })}
      </div>
      {editor && editorLane ? (
        <TeamEditorDialog
          estimateTeam={estimateTeam}
          estimates={pickerEstimates}
          key={editor.opening}
          lane={editorLane.lane}
          laneId={editor.laneId}
          onOpenChange={(open) => {
            if (!open) setEditor(null)
          }}
          onSubmit={(values) => {
            const team = {
              name: values.name,
              memberUnitIds: values.memberUnitIds,
              reserveUnitId: values.reserveUnitId,
              objectiveIndexes: values.objectiveIndexes,
              depthOverride: values.expectedBattleClears,
            }
            if (editor.team) draft.editTeam(editor.team, team)
            else draft.addTeam(editor.laneId, team)
            setEditor(null)
            return Promise.resolve("saved")
          }}
          onlyUnlockedDefault
          open
          progress={editorLane.progress}
          roster={editorRoster}
          run={firstRun}
          team={editor.team ? asStoredTeam(editor.team, firstRun) : undefined}
          teamName={editor.team ? draft.teamName(editor.team.key) : undefined}
          teamNumber={
            evaluation.teams.filter((team) => team.laneId === editor.laneId)
              .length + 1
          }
          units={inputs.units}
        />
      ) : null}
    </section>
  )
}

/** Why a lane has no team, with the way to its units on the event page. */
function EmptyLane({
  draft,
  laneId,
  removed,
}: {
  draft: PlanDraft
  laneId: LegendaryEventLaneId
  /** The player removed the lane's teams, which is the reason. */
  removed: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  const planLane = draft.inputs.lanes.find((entry) => entry.laneId === laneId)
  const roster = draft.evaluation.rosters.get(draft.horizon)
  const gap =
    planLane && roster && !removed
      ? laneGap(planLane, roster, draft.inputs.config)
      : null
  const lane = t(`lanes.${laneId}`)
  return (
    <EmptyState
      actions={
        gap ? (
          <Button asChild variant="outline">
            <Link
              // The event page opens a phone on the lane picked last.
              onClick={() =>
                writePreference(
                  storedPreference("legendaryEvents", "mobileLane"),
                  laneId
                )
              }
              to={`/legendary-events/${draft.inputs.event.id}/teams`}
            >
              {t("planWizard.teams.gap.link", { lane })}
            </Link>
          </Button>
        ) : null
      }
      description={
        gap?.kind === "needUnits"
          ? t("planWizard.teams.gap.needUnits", { count: gap.count, lane })
          : gap
            ? t(`planWizard.teams.gap.${gap.kind}`, { lane })
            : null
      }
      icon={Users}
      testId="plan-wizard-lane-empty"
      title={t("planWizard.teams.empty")}
    />
  )
}

/** A team's units side by side at the rank they have by the last run, the upgraded ones marked and
 *  named under them: the depth below counts those ranks. */
function TeamUnits({
  draft,
  memberUnitIds,
}: {
  draft: PlanDraft
  memberUnitIds: readonly string[]
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const { inputs, evaluation, runs } = draft
  const planned = evaluation.rosters.get(runs.at(-1) ?? draft.horizon)
  const upgraded = memberUnitIds.filter(
    (unitId) =>
      planned?.get(unitId) !==
      inputs.roster.find((unit) => unit.unitId === unitId)
  )
  return (
    <>
      <div className="grid grid-cols-5 gap-1">
        {memberUnitIds.map((unitId) => (
          <div className="relative" key={unitId}>
            <EventUnitChip
              card
              focusable
              unit={eventUnitChipData(unitId, planned)}
            />
            {upgraded.includes(unitId) ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground"
              >
                <ArrowUp className="size-icon-xs" />
              </span>
            ) : null}
          </div>
        ))}
      </div>
      {upgraded.length > 0 ? (
        <p
          className="flex items-start gap-1 text-xs text-muted-foreground"
          data-testid="plan-wizard-team-upgraded"
        >
          <ArrowUp aria-hidden="true" className="size-icon-sm shrink-0" />
          {t("planWizard.teams.upgraded", {
            names: new Intl.ListFormat(i18n.language, {
              style: "short",
              type: "unit",
            }).format(upgraded.map((unitId) => inputs.nameOf(unitId))),
          })}
        </p>
      ) : null}
    </>
  )
}

function TeamRow({
  draft,
  team,
  swap,
  battles,
  onRemove,
  onEdit,
}: {
  draft: PlanDraft
  team: DraftTeam
  swap: TeamSwap | undefined
  /** The lane's battle count, for the depth bars. */
  battles: number
  onRemove: () => void
  onEdit: () => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const name = draft.teamName(team.key)
  // The ticked upgrades can deepen a team past what the event board and the Teams tab show for the
  // synced roster: say what it reaches without them.
  const planLane = draft.inputs.lanes.find(
    (entry) => entry.laneId === team.laneId
  )
  const syncedDepth = planLane
    ? syncedDepthBelowPlan(team, draft.runs, planLane, draft.inputs)
    : null
  const points = swap
    ? numberFormat(i18n.language).format(Math.round(swap.gain))
    : ""
  const addedObjectives = swap
    ? objectivesAddedBySameUnits(team, swap.replacements).flatMap((index) => {
        const objective = draft.inputs.event[
          team.laneId
        ].unitsRestrictions.find((entry) => entry.index === index)
        return objective ? [objectiveLabel(objective).label] : []
      })
    : []
  const laneObjectives = draft.inputs.event[team.laneId].unitsRestrictions
  const covered = team.objectiveIndexes.flatMap((index) => {
    const objective = laneObjectives.find((entry) => entry.index === index)
    return objective ? [{ index, ...objectiveLabel(objective) }] : []
  })
  return (
    <li
      className="flex flex-col gap-2 rounded-xl border p-3"
      data-stored={team.storedId !== null}
      data-testid="plan-wizard-team"
    >
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 font-medium wrap-break-word">
          {name}
        </span>
        {team.storedId !== null ? (
          <Badge variant="outline">{t("planWizard.teams.yours")}</Badge>
        ) : null}
        <IconButton
          data-testid="plan-wizard-team-edit"
          label={t("planWizard.teams.editTeam", { name })}
          onClick={onEdit}
        >
          <Pencil aria-hidden="true" />
        </IconButton>
        <IconButton
          data-testid="plan-wizard-team-remove"
          label={t("planWizard.teams.removeTeam", { name })}
          onClick={onRemove}
        >
          <X aria-hidden="true" />
        </IconButton>
      </div>
      {covered.length > 0 ? (
        // The first 3 then "+N" (4 shows whole), named in one hint that works on touch and
        // keyboard too (ui-style-guide rules 6, 8; LE audit 4, W4).
        <HintTrigger
          className="self-start"
          data-testid="plan-wizard-team-objectives"
          hint={
            <ul className="flex flex-col gap-1">
              {covered.map(({ index, label, icon }) => (
                <li className="flex items-center gap-2" key={index}>
                  <ObjectiveIcon icon={icon} />
                  {label}
                </li>
              ))}
            </ul>
          }
          label={t("planWizard.teams.objectivesCovered", {
            objectives: new Intl.ListFormat(i18n.language, {
              style: "short",
              type: "unit",
            }).format(covered.map(({ label }) => label)),
          })}
        >
          <span aria-hidden="true" className="flex items-center gap-1">
            {(covered.length > 4 ? covered.slice(0, 3) : covered).map(
              ({ index, icon }) => (
                <ObjectiveIcon icon={icon} key={index} />
              )
            )}
            {covered.length > 4 ? (
              <span className="text-xs text-muted-foreground tabular-nums">
                {t("planWizard.teams.objectivesMore", {
                  count: covered.length - 3,
                })}
              </span>
            ) : null}
          </span>
        </HintTrigger>
      ) : null}
      <TeamUnits draft={draft} memberUnitIds={team.memberUnitIds} />
      <ul
        className="mt-auto flex flex-col gap-1"
        data-testid="plan-wizard-team-depth"
      >
        {draft.runs.map((run) => {
          const depth = team.depthByRun[run] ?? 0
          const share = battles > 0 ? Math.min(100, (depth / battles) * 100) : 0
          return (
            <li
              className="flex items-center gap-2 text-xs text-muted-foreground"
              key={run}
            >
              <span className="w-36 shrink-0 tabular-nums">
                {t("planWizard.teams.depthOf", { run, depth, battles })}
              </span>
              <span
                aria-hidden="true"
                className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
              >
                {/* The LE bar colour for battles reached, as on the event page (LE audit 3, T4). */}
                <span
                  className="block h-full rounded-full bg-(--event-legendary)"
                  style={{ width: `${share}%` }}
                />
              </span>
            </li>
          )
        })}
      </ul>
      {syncedDepth !== null ? (
        <p
          className="text-xs text-muted-foreground"
          data-testid="plan-wizard-team-depth-synced"
        >
          {t("planWizard.teams.depthWithoutUpgrades", { depth: syncedDepth })}
        </p>
      ) : null}
      {swap ? (
        <div
          className="flex flex-col gap-2 rounded-lg bg-muted/60 p-2 text-sm"
          data-testid="plan-wizard-swap"
        >
          <p>
            {addedObjectives.length > 0
              ? t("planWizard.teams.swapSame", {
                  objectives: new Intl.ListFormat(i18n.language, {
                    type: "conjunction",
                  }).format(addedObjectives),
                  points,
                })
              : t("planWizard.teams.swap", { points })}
          </p>
          {swap.replacements
            .filter(
              // The kept team's own units are already shown above.
              (replacement) =>
                memberKey(replacement.memberUnitIds) !==
                memberKey(team.memberUnitIds)
            )
            .map((replacement) => (
              <TeamUnits
                draft={draft}
                key={replacement.key}
                memberUnitIds={replacement.memberUnitIds}
              />
            ))}
          <div className="flex gap-2">
            <Button
              data-testid="plan-wizard-swap-accept"
              onClick={onRemove}
              size="sm"
            >
              {t("planWizard.teams.swapAccept")}
            </Button>
            <Button
              data-testid="plan-wizard-swap-skip"
              onClick={() => draft.skipSwap(team.key)}
              size="sm"
              variant="outline"
            >
              {t("planWizard.teams.swapSkip")}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  )
}
