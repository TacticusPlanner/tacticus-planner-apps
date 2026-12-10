import { useId, useMemo, useRef, useState } from "react"
import type { SubmitEvent } from "react"
import { useTranslation } from "react-i18next"
import { Pencil } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Spinner } from "@workspace/ui/components/spinner"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import {
  buildLanePointsModel,
  teamClearedThrough,
  useObjectiveLabel,
} from "@/entities/legendary-event"
import type {
  ClearEstimate,
  LaneProgressView,
  LegendaryEventLane,
  LegendaryEventLaneId,
  LegendaryEventRosterUnit,
  LegendaryEventRun,
  LegendaryEventTeam,
  LegendaryEventUnit,
} from "@/entities/legendary-event"
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"
import { cn } from "@workspace/ui/lib/utils"

import type { TeamDraft } from "../model/plan-patches"
import {
  TEAM_NAME_MAX_LENGTH,
  canSaveDraft,
  checkedObjectives,
  defaultTeamName,
  draftNeedsMembers,
  effectiveTeamName,
  emptyEditorDraft,
  initialEditorDraft,
  toTeamDraft,
  toggleMember,
  toggleReserve,
} from "../model/team-editor-draft"
import {
  clearDepthSummary,
  draftDepthPill,
  editStartsFromEstimate,
} from "../model/clear-depth-display"
import type { PickerEstimates, PickerGoalsPreview } from "../model/team-picker"
import { depthEstimateContext } from "../model/depth-estimate-context"
import type { DepthEstimateContext } from "../model/depth-estimate-context"
import type { PlanMutationOutcome } from "../model/use-legendary-event-plan"
import { ClearDepthEditor } from "./clear-depth-editor"
import { ClearDepthField } from "./clear-depth-field"
import { TeamEditorPanelMembers, TeamEditorTray } from "./team-editor-tray"
import { TeamUnitPicker } from "./team-unit-picker"
import { useUnitName } from "@/shared/unit-name"

/**
 * The team editor (design D3, D7, D8; create team B from the Dec 10 feedback): a dialog on desktop
 * and a full-screen sheet on a phone. Opened empty from Create team, with a suggestion's members
 * from Use this team, or prefilled from Edit; mount it with a fresh `key` per opening so the draft
 * starts from the team. The team covers exactly what its members derive; the depth is the current
 * run's, and mirrors the card: the members' live estimate shows while no manual depth is set.
 * Below three members Save is unavailable and the editor says a team needs three characters. The
 * dialog closes only once the save succeeded: after a conflict or an error the draft stays for
 * another try; after a conflict (the plan was reloaded, this save was not applied) it says so.
 *
 * On a phone the body reads Name, then the picker (search, objective chips, unit rows); the footer
 * holds the tray (member portraits, the reserve slot, Team n/5, the clear depth pill, which opens
 * the depth editor's half-height sheet over this one: an agreed exception) above Cancel and Save
 * team. On desktop the picker fills the left and a panel on the right holds Name, the team's
 * rows with the reserve, and the clear depth stepper; Cancel and Save team sit in the footer.
 * The reserve is picked from the list: "Add a reserve" switches the list's taps to the reserve
 * until one is picked.
 *
 * A new team also offers Save and add another (design D3): after a successful save the draft is
 * reset for the next team on the lane while the picker's chips, search, Units and Goals Preview
 * stay, and focus moves to the search field.
 */
export function TeamEditorDialog({
  open,
  onOpenChange,
  laneId,
  lane,
  units,
  roster,
  team,
  teamName,
  teamNumber,
  run,
  onlyUnlockedDefault,
  onSubmit,
  estimateTeam,
  initialMemberUnitIds,
  initialReserveUnitId,
  initialObjectives,
  goalsPreview,
  goalLines,
  progress,
  estimates,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  laneId: LegendaryEventLaneId
  lane: LegendaryEventLane
  units: readonly LegendaryEventUnit[]
  roster: readonly LegendaryEventRosterUnit[] | undefined
  /** The team being edited; absent for a new team. */
  team?: LegendaryEventTeam
  /** The edited team's display name: the name field starts from it and the title names it. */
  teamName?: string
  /** N of the "Team N" fallback name. */
  teamNumber: number
  run: LegendaryEventRun
  onlyUnlockedDefault: boolean
  /** `shown` is the estimate behind the saved depth, for the override log (design D8). */
  onSubmit: (
    draft: TeamDraft,
    shown: DepthEstimateContext
  ) => Promise<PlanMutationOutcome>
  /** The lane's estimator; absent while estimates are unavailable. */
  estimateTeam?: (memberUnitIds: readonly string[]) => ClearEstimate | null
  /** A new team's members, in order (a team suggestion); ignored when editing a team. */
  initialMemberUnitIds?: readonly string[]
  /** A new team's reserve (a team suggestion's); ignored when editing a team. */
  initialReserveUnitId?: string | null
  /** The picker's objective chips selected on opening (a team suggestion's objectives); an edited
   *  team's own objectives when absent. */
  initialObjectives?: readonly number[]
  goalsPreview?: PickerGoalsPreview
  /** A unit's goal badge lines; absent or empty shows no badge. */
  goalLines?: (unitId: string) => readonly string[]
  /** The lane's synced progress; undefined while it loads or failed (nothing is cleared). */
  progress?: LaneProgressView
  /** The lane's unit clear estimates and power inputs for the picker; absent when unavailable. */
  estimates?: PickerEstimates
}) {
  const { t } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const nameId = useId()
  const needsMembersId = useId()
  const context = { lane, units }
  const [initialDraft] = useState(() =>
    initialEditorDraft(
      team,
      run,
      context,
      initialMemberUnitIds,
      teamName,
      initialReserveUnitId
    )
  )
  const [draft, setDraft] = useState(initialDraft)
  const [saving, setSaving] = useState(false)
  const [pulse, setPulse] = useState(0)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const isMobile = useIsMobile()
  const [reloaded, setReloaded] = useState(false)
  const objectives = lane.unitsRestrictions.toSorted(
    (a, b) => a.index - b.index
  )
  const checked = checkedObjectives(draft)
  const defaultName = defaultTeamName(
    laneId,
    objectives
      .filter((objective) => checked.includes(objective.index))
      .map((objective) => objectiveLabel(objective).label),
    t("teams.editor.defaultName", { number: teamNumber })
  )
  const name = effectiveTeamName(draft, defaultName)
  const nameTooLong = name.length > TEAM_NAME_MAX_LENGTH
  const needsMembers = draftNeedsMembers(draft)
  const canSave = canSaveDraft(draft, name) && !saving
  const estimate =
    draft.memberUnitIds.length > 0
      ? (estimateTeam?.(draft.memberUnitIds) ?? null)
      : null
  const owned = roster
    ? new Set(roster.map((entry) => entry.unitId as string))
    : undefined
  const model = useMemo(() => buildLanePointsModel(lane), [lane])
  const lockedMemberCount = owned
    ? draft.memberUnitIds.filter((unitId) => !owned.has(unitId)).length
    : 0
  // The battles the covered objectives already cleared: the depth pill starts after them, as the
  // team card's does.
  const cleared = teamClearedThrough(model, progress, checked)
  const depthSummary = clearDepthSummary(draft.depth, estimate)
  const [pickingReserve, setPickingReserve] = useState(false)
  const [depthOpen, setDepthOpen] = useState(false)
  const unitName = useUnitName()
  const nameOfUnit = (unitId: string) => unitName("Character", unitId)

  const handleToggleMember = (unitId: string) => {
    const result = toggleMember(draft, unitId, context)
    if (result.refused) setPulse((count) => count + 1)
    else setDraft(result.draft)
  }
  const handleToggleReserve = (unitId: string) => {
    setDraft((current) => toggleReserve(current, unitId, context))
    setPickingReserve(false)
  }

  const save = async (addAnother: boolean) => {
    if (!canSave) return
    setSaving(true)
    setReloaded(false)
    const outcome = await onSubmit(
      toTeamDraft(draft, name),
      depthEstimateContext(estimate, {
        fromEstimate: editStartsFromEstimate(initialDraft.depth, estimate),
        teamPower: null,
        memberCount: draft.memberUnitIds.length,
        unitIds: draft.memberUnitIds,
        objectiveIndexes: checked,
        source: "editor",
      })
    )
    setSaving(false)
    setReloaded(outcome === "conflict")
    if (outcome !== "saved") return
    if (addAnother) {
      setDraft(emptyEditorDraft())
      setPickingReserve(false)
      searchInputRef.current?.focus()
    } else {
      onOpenChange(false)
    }
  }
  const handleSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    void save(false)
  }
  const actionClassName = isMobile ? "h-11" : undefined
  const saveAnother = team ? null : (
    <Button
      aria-describedby={needsMembers ? needsMembersId : undefined}
      className={actionClassName}
      data-testid="team-editor-save-another"
      disabled={!canSave}
      onClick={() => void save(true)}
      type="button"
      variant="ghost"
    >
      {t("teams.editor.saveAndAddAnother")}
    </Button>
  )

  const nameField = (
    <div
      className={cn(
        "flex flex-col gap-1.5",
        isMobile && "flex-row flex-wrap items-center gap-x-3"
      )}
    >
      <label className="text-sm font-medium" htmlFor={nameId}>
        {t("teams.editor.name")}
      </label>
      <Input
        className={isMobile ? "min-w-0 flex-1" : undefined}
        aria-invalid={nameTooLong || undefined}
        data-testid="team-editor-name"
        id={nameId}
        onChange={(event) =>
          setDraft((current) => ({
            ...current,
            name: event.target.value,
          }))
        }
        placeholder={defaultName}
        value={draft.name ?? defaultName}
      />
      {nameTooLong ? (
        <p className="basis-full text-sm text-destructive">
          {t("teams.editor.nameTooLong", { max: TEAM_NAME_MAX_LENGTH })}
        </p>
      ) : null}
    </div>
  )
  const slots = {
    memberUnitIds: draft.memberUnitIds,
    reserveUnitId: draft.reserveUnitId,
    nameOf: nameOfUnit,
    onRemoveMember: handleToggleMember,
    onRemoveReserve: handleToggleReserve,
    pickingReserve,
    onPickReserve: setPickingReserve,
    pulse,
    needsMembersId,
  }
  const pill = draftDepthPill(depthSummary, cleared)
  const pillText =
    pill.kind === "unset"
      ? t("teams.depthBar.unsetShort")
      : pill.kind === "none"
        ? t("teams.depthBar.cannotClearShort")
        : pill.kind === "done"
          ? t("teams.depthBar.doneShort")
          : pill.from === pill.to
            ? t("teams.depthBar.rangeOne", { battle: pill.to })
            : t("teams.depthBar.rangeFrom", { from: pill.from, to: pill.to })
  const pillState =
    pill.kind === "unset"
      ? t("teams.depthBar.unset")
      : pill.kind === "none"
        ? t("teams.depthBar.cannotClear")
        : pill.kind === "done"
          ? t("teams.depthBar.doneLabel", { cleared: pill.cleared })
          : t("teams.depthBar.rangeLabel", { from: pill.from, to: pill.to })
  const estimated =
    (pill.kind === "range" || pill.kind === "none") && pill.estimated
  const depthPill = (
    <Button
      aria-label={`${t("teams.editor.depth", { run })}: ${pillState}${
        estimated ? `, ${t("estimates.estimated")}` : ""
      }`}
      className={cn(
        "shrink-0 rounded-full tabular-nums",
        pill.kind === "range"
          ? "border-transparent bg-(--event-legendary)/20"
          : "text-muted-foreground"
      )}
      data-estimated={estimated ? "true" : undefined}
      data-testid="team-editor-depth-pill"
      onClick={() => setDepthOpen(true)}
      type="button"
      variant="outline"
    >
      {pillText}
      {estimated ? (
        <span className="text-xs font-normal text-muted-foreground">
          {t("teams.editor.estimate")}
        </span>
      ) : null}
      <Pencil aria-hidden="true" />
    </Button>
  )
  const picker = (
    <TeamUnitPicker
      estimates={estimates}
      goalLines={goalLines}
      goalsPreview={goalsPreview}
      initialObjectives={initialObjectives ?? team?.objectiveIndexes}
      lane={lane}
      memberUnitIds={draft.memberUnitIds}
      onToggleMember={handleToggleMember}
      onToggleReserve={handleToggleReserve}
      onlyUnlockedDefault={onlyUnlockedDefault}
      pickingReserve={pickingReserve}
      progress={progress}
      reserveUnitId={draft.reserveUnitId}
      roster={roster}
      searchInputRef={searchInputRef}
      units={units}
    />
  )

  return (
    <ResponsiveDialog
      data-testid="team-editor"
      onOpenAutoFocus={(event) => {
        // The generated name is usually kept: focus the dialog itself, not the name field (which
        // would also raise the keyboard on a phone).
        event.preventDefault()
        if (event.currentTarget instanceof HTMLElement) {
          event.currentTarget.focus()
        }
      }}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next)
      }}
      open={open}
      preventOutsideClose
    >
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit}>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>
            {team
              ? t("teams.editor.editTitle", { name: teamName ?? team.name })
              : t("teams.editor.createTitle", {
                  lane: t(`lanes.${laneId}`),
                })}
          </ResponsiveDialogTitle>
        </ResponsiveDialogHeader>
        {isMobile ? (
          <ResponsiveDialogBody className="gap-3">
            {nameField}
            {picker}
            {saveAnother}
          </ResponsiveDialogBody>
        ) : (
          // Desktop: the picker on the left, the team on a panel at the right that stays in view
          // while the list scrolls (create team B desktop, feedback Dec 10).
          <ResponsiveDialogBody className="flex-row items-start gap-6">
            <div className="flex min-w-0 flex-1 flex-col gap-3">{picker}</div>
            <aside
              aria-label={t("teams.editor.members")}
              className="sticky top-0 flex w-72 shrink-0 flex-col gap-4 border-l pl-6"
              data-testid="team-editor-panel"
            >
              {nameField}
              <TeamEditorPanelMembers {...slots} />
              <section className="flex flex-col gap-2 border-t pt-3">
                <h3 className="text-sm font-medium">
                  {t("teams.editor.depth", { run })}
                </h3>
                <ClearDepthField
                  align="start"
                  battleCount={lane.battleIds.length}
                  data-testid="team-editor-depth"
                  estimate={estimate}
                  lockedMemberCount={lockedMemberCount}
                  onChange={(depth) =>
                    setDraft((current) => ({ ...current, depth }))
                  }
                  value={draft.depth}
                />
              </section>
            </aside>
          </ResponsiveDialogBody>
        )}
        {reloaded ? (
          <p
            className="px-6 pt-2 text-sm text-destructive"
            data-testid="team-editor-not-saved"
            role="alert"
          >
            {t("teams.editor.notSaved")}
          </p>
        ) : null}
        <ResponsiveDialogFooter>
          {isMobile ? <TeamEditorTray {...slots} depth={depthPill} /> : null}
          <div
            className="flex shrink-0 gap-2 max-md:basis-full max-md:*:flex-1 md:w-full"
            data-testid="team-editor-actions"
          >
            {/* A secondary action is ghost and comes first, at the left (ui-style-guide rule 8);
                on a phone it moves to the end of the body so the footer keeps two buttons. */}
            {isMobile ? null : <span className="mr-auto">{saveAnother}</span>}
            <Button
              className={actionClassName}
              disabled={saving}
              onClick={() => onOpenChange(false)}
              type="button"
              variant="outline"
            >
              {t("teams.editor.cancel")}
            </Button>
            <Button
              aria-describedby={needsMembers ? needsMembersId : undefined}
              className={actionClassName}
              data-testid="team-editor-save"
              disabled={!canSave}
              type="submit"
            >
              {saving ? (
                <Spinner aria-label={t("teams.editor.saving")} />
              ) : null}
              {t("teams.editor.save")}
            </Button>
          </div>
        </ResponsiveDialogFooter>
      </form>
      {isMobile ? (
        <ClearDepthEditor
          battleCount={lane.battleIds.length}
          cleared={cleared}
          data-testid="team-editor-depth"
          estimate={estimate}
          lockedMemberCount={lockedMemberCount}
          onChange={(depth) => setDraft((current) => ({ ...current, depth }))}
          onOpenChange={setDepthOpen}
          open={depthOpen}
          title={t("teams.editor.depth", { run })}
          value={draft.depth}
        />
      ) : null}
    </ResponsiveDialog>
  )
}
