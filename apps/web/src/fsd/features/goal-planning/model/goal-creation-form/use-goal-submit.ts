import { useState } from "react"
import type { SubmitEvent } from "react"
import { useTranslation } from "react-i18next"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import type { UnitId } from "@workspace/game-domain"

import {
  buildCreateGoalSnapshot,
  createCombinedGoals,
  goalQueries,
} from "@/entities/goal"
import type { GoalKind, ProjectMembership } from "@/entities/goal"
import { projectQueries } from "@/entities/project"
import { apiIssue } from "@/shared/api"
import { usePlayerDataStatus } from "@/shared/player-data-status"
import { useUnitName } from "@/shared/unit-name"

import { goalCreateErrorText } from "../goal-create-error"
import { buildCombinedGoalSpecs } from "./goal-spec-builder"
import type { EntityType } from "./use-create-goal-form"

type SpecParams = Parameters<typeof buildCombinedGoalSpecs>[0]
type SnapshotContext = Omit<
  Parameters<typeof buildCreateGoalSnapshot>[0],
  "spec"
>

/**
 * Submission state (status/error/"create another") and the submit handler itself — assembles the
 * combined-goal specs (pure builder in `goal-spec-builder.ts`) and their snapshots (pure builder
 * in `goal-snapshot-builder.ts`), fires the mutation, and resets or closes the sheet on success.
 * The created goals are written into their cached details; the goal lists and the member lists of
 * the projects they joined are refetched, since a new goal changes both (spec: client-data-freshness).
 * A `validation` refusal syncs the roster: the API checks the targets against a newer one than this
 * device may hold, and the form's starts follow the synced unit (see `use-entity-prefill.ts`).
 * Kept out of `use-create-goal-form.ts` so that file stays under the 800-line ceiling; takes the
 * rest of that hook's assembled state as plain params rather than owning any of it itself.
 */
export function useGoalSubmit({
  entityId,
  entityType,
  canSubmit,
  selectedProjects,
  specParams,
  startPaused,
  notes = {},
  position = null,
  snapshotContext,
  onOpenChange,
  resetForm,
}: {
  entityId: UnitId | undefined
  entityType: EntityType
  canSubmit: boolean
  selectedProjects: ProjectMembership[]
  specParams: SpecParams
  startPaused: boolean
  /** Each goal type card's note, sent on every goal of that type the user configured (not on an
   *  auto-suggested prerequisite). */
  notes?: Partial<Record<GoalKind, string>>
  /** Where the new goals go in the global priority order (1-based); null appends them. */
  position?: number | null
  snapshotContext: SnapshotContext
  onOpenChange: (open: boolean) => void
  resetForm: () => void
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const getUnitName = useUnitName()
  const { syncNow } = usePlayerDataStatus()
  const [createAnother, setCreateAnother] = useState(false)
  const createGoals = useMutation({
    // Builds the request inside the mutation so a builder failure reports like a rejected request.
    mutationFn: (unitId: UnitId) => {
      const specs = buildCombinedGoalSpecs(specParams)
      return createCombinedGoals({
        entityType,
        entityId: unitId,
        projects: selectedProjects.length > 0 ? selectedProjects : null,
        goals: specs.map((spec) => {
          // A card's note goes on the goals of that type the user configured, never on an
          // auto-suggested prerequisite.
          const note = specParams.enabledTypes.has(spec.goalType)
            ? notes[spec.goalType]?.trim()
            : undefined
          return {
            ...spec,
            ...(note ? { notes: note } : {}),
            snapshot: buildCreateGoalSnapshot({ ...snapshotContext, spec }),
          }
        }),
        ...(position !== null ? { position } : {}),
        // Omitted rather than sent as false when off, so the default path's body stays byte-identical
        // to today's — the API's own default is what produces the Active goal.
        ...(startPaused ? { startPaused: true } : {}),
      })
    },
    onSuccess: ({ goals }) => {
      for (const goal of goals) {
        queryClient.setQueryData(goalQueries.detail(goal.goalId).queryKey, goal)
      }
      // The new goals join the goals lists and their projects' `goalIds`.
      void queryClient.invalidateQueries({ queryKey: goalQueries.lists() })
      void queryClient.invalidateQueries({
        queryKey: projectQueries.list().queryKey,
      })

      // Success clears the form either way (remembering the project/type choice for the next one), so
      // a reopened sheet never shows the finished goal's unit-specific targets.
      resetForm()
      if (!createAnother) {
        onOpenChange(false)
      }
    },
    onError: (error) => {
      if (apiIssue(error, "validation")) syncNow()
    },
  })
  const status = createGoals.isPending
    ? "submitting"
    : createGoals.isError
      ? "error"
      : "idle"
  // The form stays open with its draft intact on an error (only the message shown changes). A slot
  // conflict raised after the pre-check (another session took the same slot first) names the existing
  // goal holding it rather than the server's generic sentence.
  const error = createGoals.error
  const errorMessage = error ? goalCreateErrorText(t, error, getUnitName) : null

  const handleSubmit = async (event: SubmitEvent) => {
    event.preventDefault()
    if (!entityId || !canSubmit) {
      return
    }
    // Rejections are read back from the mutation (`status`/`errorMessage`), not rethrown.
    await createGoals.mutateAsync(entityId).catch(() => undefined)
  }

  return { createAnother, setCreateAnother, status, errorMessage, handleSubmit }
}
