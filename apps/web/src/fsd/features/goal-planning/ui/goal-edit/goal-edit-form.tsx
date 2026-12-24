import { useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { useQuery } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"

import { goalTargetKeyOf, useGlobalGoalPlan } from "@/entities/goal"
import type { GoalDetail } from "@/entities/goal"
import { usePlanningSettings } from "@/entities/planning-setting"
import { projectQueries } from "@/entities/project"
import { ResponsiveDialogBody, ResponsiveDialogFooter } from "@/shared/ui"

import {
  baselineGoalEditDraft,
  buildEditGoalRequest,
  goalEditChanges,
  isGoalEditDirty,
} from "../../model/goal-edit/goal-edit-draft"
import type { GoalEditDraft } from "../../model/goal-edit/goal-edit-draft"
import { useGoalEditAcquisition } from "../../model/goal-edit/use-goal-edit-acquisition"
import { goalEditMaterialNeeds } from "../../model/goal-edit/goal-edit-material-needs"
import { useMythicMaterialSelection } from "../../model/goal-creation-form/use-mythic-material-selection"
import { useGoalEditSave } from "../../model/goal-edit/use-goal-edit-save"
import { useGoalLocationGroups } from "../../model/farming/use-goal-location-groups"
import { useGoalCatalog } from "../../model/shared/use-goal-catalog"
import {
  getChangedGoalTargetIssue,
  upgradeRangeEnd,
} from "../../model/target-edit/goal-target-edit"
import { goalEditIssues } from "../../model/goal-edit/goal-edit-issues"
import { useTakenTargets } from "../../model/goal-creation-form/first-free-target"
import { GoalProjectsField } from "../projects/goal-projects-field"
import { GoalEditError } from "./goal-edit-error"
import { GoalEditFarmingFields, GoalEditNotesField } from "./goal-edit-fields"
import { GoalEditPriorityField } from "./goal-edit-priority-field"
import { MythicMaterialSourceField } from "../create-goal/mythic-material-source-field"
import { GoalEditTarget } from "./goal-edit-target"
import { GoalEditCard } from "./goal-edit-card"
import { GoalLinksField } from "../shared/goal-links-field"
import { upgradeLinkReach } from "../../model/goal-creation-form/upgrade-links"
import { useGoalEditEstimate } from "../../model/goal-edit/use-goal-edit-estimate"
import { usePlayerChunk } from "@/shared/local-data"
import { readyData } from "@/shared/lib"
import { chunkOrUndefined } from "../../model/shared/read-data"
import { abilityCapForUnit, isProgression } from "@workspace/game-domain"

/**
 * The Edit goal form (body + footer): one `GoalEditDraft` for every editable field and one Save that
 * submits only the changed sections in a single request. `edits` holds just what the owner touched, laid
 * over the goal as loaded, so untouched fields follow the goal and a "refresh and retry" after a stale
 * revision keeps the owner's edits. Mounted only once the goal (and, for source pickers, the catalog)
 * has loaded, so the acquisition picker seeds from the saved goal.
 */
/** The unit's live state from the synced roster: its progression (the Ability card's "Rarity cap"
 * falls back to where the goal started) and the live rank, progression and ability levels the Rank
 * and Ascension ladders mark Current and the Ability steppers count from (none when the roster has
 * no entry, so the cards fall back to the goal's start). */
function useUnitProgression(detail: GoalDetail) {
  const characters = readyData(usePlayerChunk("characters", chunkOrUndefined))
  const mows = readyData(usePlayerChunk("mows", chunkOrUndefined))
  const character =
    detail.entityType === "Mow"
      ? undefined
      : characters?.find((unit) => unit.unitId === detail.entityId)
  const synced =
    character ?? mows?.find((unit) => unit.unitId === detail.entityId)
  const start = detail.config.progression?.start
  return {
    character,
    mow: character ? undefined : synced,
    progression:
      synced?.progressionIndex ??
      (start && isProgression(start) ? start : "Common:None"),
    current: {
      rank: character?.rank,
      progression: synced?.progressionIndex,
      ability: synced
        ? {
            active: synced.abilities[0]?.level ?? 1,
            passive: synced.abilities[1]?.level ?? 1,
          }
        : undefined,
    },
  }
}

export function GoalEditForm({
  detail,
  portalContainer,
  onDirtyChange,
  onOpenGoal,
  onRequestClose,
  onSaved,
}: {
  detail: GoalDetail
  portalContainer: HTMLElement | null
  onDirtyChange: (dirty: boolean) => void
  onOpenGoal?: (goalId: string) => void
  onRequestClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const catalog = useGoalCatalog()
  const { settings: planningSettings } = usePlanningSettings()
  const plan = useGlobalGoalPlan()
  const projectsQuery = useQuery({
    ...projectQueries.list(),
    enabled: isAuthenticated,
  })
  const projects = projectsQuery.data?.projects ?? []
  const acquisition = useGoalEditAcquisition({
    detail,
    charactersById: catalog.charactersById,
    mowsById: catalog.mowsById,
    unlockShardCostsById: catalog.unlockShardCostsById,
    ascensionCostsById: catalog.ascensionCostsById,
    battlesById: catalog.battlesById,
    dailyEnergy: planningSettings.dailyEnergy,
  })
  const saver = useGoalEditSave({ goalId: detail.goalId, onSaved })
  const inventoryUpgrades = readyData(
    usePlayerChunk("inventory-upgrades", chunkOrUndefined)
  )
  const ownedQuantities = useMemo(
    () =>
      inventoryUpgrades
        ? new Map(
            inventoryUpgrades.map((entry) => [entry.upgradeId, entry.amount])
          )
        : undefined,
    [inventoryUpgrades]
  )

  const inFlightIds = plan.inFlight.map((goal) => goal.goalId)
  const currentPosition = inFlightIds.indexOf(detail.goalId) + 1
  const total = inFlightIds.length
  // No select until the order has loaded, and none for a goal that holds no global position.
  const position = !plan.loading && currentPosition > 0 ? currentPosition : null

  const sourcesBaseline = acquisition.usesAcquisitionSources
    ? acquisition.baselineSources
    : (detail.config.acquisitionSources ?? null)
  const baseline = baselineGoalEditDraft(detail, {
    acquisitionSources: sourcesBaseline,
    priorityPosition: position,
  })
  const [edits, setEdits] = useState<Partial<GoalEditDraft>>({})
  const editedTarget =
    edits.target !== undefined ? edits.target : baseline.target
  // Rank/Upgrade/MoW-Ability goals' Mythic-material shop offers (add-mythic-material-shop-sources):
  // listed for the materials the draft target needs; `null` keeps the saved choice (or the default).
  const mythicMaterials = useMythicMaterialSelection({
    needs: goalEditMaterialNeeds(detail, editedTarget, catalog),
    upgradesById: catalog.upgradesById,
    seed: acquisition.usesAcquisitionSources
      ? null
      : detail.config.acquisitionSources,
  })
  const draft: GoalEditDraft = {
    ...baseline,
    ...edits,
    acquisitionSources: acquisition.usesAcquisitionSources
      ? acquisition.sources
      : (mythicMaterials.acquisitionSources ?? sourcesBaseline),
  }
  const edit = (patch: Partial<GoalEditDraft>) =>
    setEdits((current) => ({ ...current, ...patch }))

  const projectsValid = draft.projectIds.length > 0
  const { allLocations, overrideValid } = useGoalLocationGroups(
    detail,
    catalog.upgradesById,
    catalog.charactersById,
    draft.farmingLocationIds
  )
  // Upgrade goals: the goals it counts toward, and the linked Rank end its quantities reach past its range.
  const linkReach = upgradeLinkReach(
    detail,
    plan.inFlight,
    draft.linkedGoalIds,
    upgradeRangeEnd(draft.target)
  )
  const targetIssue = draft.target
    ? getChangedGoalTargetIssue(detail, draft.target)
    : null
  const issues = (draft.target ? goalEditIssues(detail, draft.target) : []).map(
    ({ kind, field, code, messageKey }) => ({
      kind,
      field,
      code,
      message: t(messageKey),
    })
  )
  // Other in-flight goals' targets of this unit and kind; this goal's own stored target is free.
  const { takenFor } = useTakenTargets(detail.entityType, detail.entityId)
  const ownKey = goalTargetKeyOf(detail)
  const takenKeys = new Set(
    [...takenFor(detail.goalType)].filter((key) => key !== ownKey)
  )
  const unitProgression = useUnitProgression(detail)
  const live = useMemo(
    () => ({
      character: unitProgression.character,
      mow: unitProgression.mow,
    }),
    [unitProgression.character, unitProgression.mow]
  )
  const previews = useGoalEditEstimate({
    detail,
    target: draft.target,
    catalog,
    acquisition,
    mythicMaterials,
    dailyEnergy: planningSettings.dailyEnergy,
    linkedGoalIds: draft.linkedGoalIds,
    priorityPosition: draft.priorityPosition,
    plan,
    live,
  })

  const changes = goalEditChanges(baseline, draft)
  const dirty = isGoalEditDirty(changes)
  // Dirtiness also follows the acquisition and Mythic-material sub-hooks' own state, so it is
  // reported once it settles rather than from each edit handler.
  // eslint-disable-next-line react-you-might-not-need-an-effect/no-pass-data-to-parent, react-you-might-not-need-an-effect/no-pass-live-state-to-parent -- the dialog guards closing on it
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])
  const canSave =
    dirty &&
    !saver.isSaving &&
    targetIssue === null &&
    overrideValid &&
    projectsValid

  const sourcesField = (
    <GoalEditFarmingFields
      acquisition={acquisition}
      allLocations={allLocations}
      battlesById={catalog.availableBattlesById}
      detail={detail}
      onLocationsChange={(farmingLocationIds) => edit({ farmingLocationIds })}
      overrideValid={overrideValid}
      selectedLocations={draft.farmingLocationIds}
    />
  )
  const mythicField = (
    <MythicMaterialSourceField selection={mythicMaterials} showSpend={false} />
  )
  const notesField = (
    <GoalEditNotesField
      notes={draft.notes}
      onChange={(notes) => edit({ notes })}
    />
  )

  const save = () =>
    void saver.save(
      buildEditGoalRequest(detail, draft, changes, plan.orderRevision)
    )
  const reloadOrder = () => {
    if (saver.error?.kind !== "order") return
    const { order } = saver.error
    saver.reloadOrder(order)
    // The reloaded list may be shorter than the position the owner picked.
    if (edits.priorityPosition != null) {
      edit({
        priorityPosition: Math.min(
          edits.priorityPosition,
          order.goalIds.length
        ),
      })
    }
  }

  return (
    <>
      <ResponsiveDialogBody>
        <div
          className="grid content-start items-start gap-x-6 gap-y-3 pb-3 text-sm @2xl:grid-cols-2"
          data-testid="goal-edit-form"
        >
          {/* Priority comes first: it is the edit players make most (move-goal-edit-priority-first). */}
          {draft.priorityPosition !== null ? (
            <GoalEditPriorityField
              onChange={(priorityPosition) => edit({ priorityPosition })}
              portalContainer={portalContainer}
              occupants={plan.inFlight}
              position={draft.priorityPosition}
              total={total}
            />
          ) : null}

          {draft.target || detail.goalType === "Unlock" ? (
            <div className="col-span-full">
              <GoalEditTarget detail={detail}>
                <GoalEditCard
                  current={unitProgression.current}
                  detail={detail}
                  draft={draft.target}
                  farmingStrategy={draft.farmingStrategy}
                  issues={issues}
                  links={
                    detail.goalType === "Upgrade" ? (
                      <GoalLinksField
                        candidates={linkReach.candidates}
                        onChange={(linkedGoalIds) => edit({ linkedGoalIds })}
                        reachesTo={linkReach.reachesTo}
                        selected={draft.linkedGoalIds}
                      />
                    ) : undefined
                  }
                  linkedRanks={linkReach.targets}
                  manualXp={draft.manualXp}
                  onManualXpChange={(manualXp) => edit({ manualXp })}
                  mythic={mythicField}
                  note={notesField}
                  onChange={(target) => edit({ target })}
                  onFarmingStrategyChange={(farmingStrategy) =>
                    edit({ farmingStrategy })
                  }
                  ownedQuantities={ownedQuantities}
                  portalContainer={portalContainer}
                  previews={previews}
                  rarityCap={abilityCapForUnit(
                    detail.entityType,
                    unitProgression.progression
                  )}
                  sources={sourcesField}
                  takenKeys={takenKeys}
                  units={catalog}
                  upgradesById={catalog.upgradesById}
                />
              </GoalEditTarget>
            </div>
          ) : (
            // A Completed or Archived goal keeps its preferences and notes, without a target to change.
            <div className="col-span-full grid gap-3">
              {sourcesField}
              {mythicField}
              {notesField}
            </div>
          )}

          <GoalProjectsField
            onSelectionChange={(projectIds) => edit({ projectIds })}
            portalContainer={portalContainer}
            projects={projects}
            projectsValid={projectsValid}
            selectedProjectIds={draft.projectIds}
          />
        </div>
      </ResponsiveDialogBody>

      <ResponsiveDialogFooter>
        {saver.error ? (
          <div className="max-md:basis-full md:mr-auto">
            <GoalEditError
              error={saver.error}
              onOpenGoal={onOpenGoal}
              onRefreshGoal={() => {
                if (saver.error?.kind === "stale") {
                  saver.refreshGoal(saver.error.current)
                }
              }}
              onReloadOrder={reloadOrder}
            />
          </div>
        ) : null}
        <Button
          data-testid="goal-edit-cancel"
          onClick={onRequestClose}
          variant="outline"
        >
          {t("goals.edit.cancel")}
        </Button>
        <Button data-testid="goal-edit-save" disabled={!canSave} onClick={save}>
          {saver.isSaving ? <Spinner /> : null}
          {t("goals.edit.save")}
        </Button>
      </ResponsiveDialogFooter>
    </>
  )
}
