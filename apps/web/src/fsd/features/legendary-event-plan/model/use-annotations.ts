import { useTranslation } from "react-i18next"
import { useQueryClient } from "@tanstack/react-query"

import {
  legendaryEventPlanQueries,
  updateLegendaryEventAnnotations,
  usePlanWriteQueue,
} from "@/entities/legendary-event"
import type {
  LegendaryEventAnnotationStatus,
  LegendaryEventLaneId,
  LegendaryEventPlan,
  PlanMutationOutcome,
} from "@/entities/legendary-event"
import { useAnalyticsActions } from "@/shared/analytics"

import {
  annotationsUnchanged,
  notClearedObjectiveIds,
  storedMarkGroups,
  withAnnotations,
} from "./annotation-patches"

/**
 * Maybe clear / Stop here marks of one event's plan (design D9). `markCell` sets one cell and
 * `markBattle` every not-cleared cell of a battle; each action is one optimistic `PUT …/annotations`
 * through the shared plan write queue (a 409 adopts the returned plan with the "reloaded" toast,
 * any other error rolls back with a translated toast). Nothing is sent when the cells already hold
 * the status. `markToken` sets the cells of one planned token (the Next token card's actions), and
 * `markTokenWithUndo` also returns the Undo that restores their earlier marks.
 */
export function useAnnotations(eventId: string) {
  const { t } = useTranslation("legendaryEvents")
  const queryClient = useQueryClient()
  const { captureEvent } = useAnalyticsActions()
  const { query, enabled, enqueue } = usePlanWriteQueue(eventId)
  const queryKey = legendaryEventPlanQueries.detail(eventId).queryKey

  const write = (
    laneId: LegendaryEventLaneId,
    battleIndex: number,
    objectiveIds: number[],
    status: LegendaryEventAnnotationStatus | null,
    scope: "cell" | "battle" | "token"
  ): Promise<PlanMutationOutcome> => {
    const cached = queryClient.getQueryData<LegendaryEventPlan>(queryKey)
    if (
      objectiveIds.length === 0 ||
      annotationsUnchanged(
        cached?.annotations,
        laneId,
        battleIndex,
        objectiveIds,
        status
      )
    ) {
      return Promise.resolve("skipped")
    }
    return enqueue({
      patch: (plan) =>
        withAnnotations(
          plan,
          laneId,
          battleIndex,
          objectiveIds,
          status,
          new Date().toISOString()
        ),
      send: (base) =>
        updateLegendaryEventAnnotations(eventId, {
          expectedRevision: base.revision,
          laneId,
          battleIndex,
          objectiveIds,
          status,
        }),
      onSaved: () =>
        captureEvent({
          type: "legendary_event_annotation_set",
          eventId,
          laneId,
          battleIndex,
          cellCount: objectiveIds.length,
          status,
          scope,
        }),
      errorMessage: t("annotations.toasts.error"),
    })
  }

  /** Marks (or unmarks, with null) one not-cleared cell. */
  const markCell = (
    laneId: LegendaryEventLaneId,
    battleIndex: number,
    objectiveId: number,
    status: LegendaryEventAnnotationStatus | null
  ) => write(laneId, battleIndex, [objectiveId], status, "cell")

  /** Marks (or clears, with null) every not-cleared cell of a battle; cleared cells are left out. */
  const markBattle = (
    laneId: LegendaryEventLaneId,
    battle: { index: number; cleared: readonly boolean[] },
    status: LegendaryEventAnnotationStatus | null
  ) =>
    write(
      laneId,
      battle.index,
      notClearedObjectiveIds(battle.cleared),
      status,
      "battle"
    )

  /** Marks (or unmarks, with null: its Undo) the cells a planned token clears (the Next token
   *  card's actions): one write. */
  const markToken = (
    laneId: LegendaryEventLaneId,
    battleIndex: number,
    objectiveIds: readonly number[],
    status: LegendaryEventAnnotationStatus | null
  ) => write(laneId, battleIndex, [...objectiveIds], status, "token")

  /** The Undo of a write to these cells: puts each back to the mark it has now (or none). */
  const undoOf = (
    laneId: LegendaryEventLaneId,
    battleIndex: number,
    objectiveIds: readonly number[],
    scope: "battle" | "token"
  ) => {
    const before = storedMarkGroups(
      queryClient.getQueryData<LegendaryEventPlan>(queryKey)?.annotations,
      laneId,
      battleIndex,
      objectiveIds
    )
    return () => {
      for (const group of before) {
        void write(laneId, battleIndex, group.objectiveIds, group.status, scope)
      }
    }
  }

  /** Marks the cells of a planned token like `markToken` and returns its Undo, which puts each
   *  cell back to the mark it had before (or none), instead of unmarking them all. */
  const markTokenWithUndo = (
    laneId: LegendaryEventLaneId,
    battleIndex: number,
    objectiveIds: readonly number[],
    status: LegendaryEventAnnotationStatus
  ) => {
    const undo = undoOf(laneId, battleIndex, objectiveIds, "token")
    void markToken(laneId, battleIndex, objectiveIds, status)
    return undo
  }

  /** Marks a battle like `markBattle` and returns its Undo (a grid Stop here that also ended a
   *  team, apps#1102). */
  const markBattleWithUndo = (
    laneId: LegendaryEventLaneId,
    battle: { index: number; cleared: readonly boolean[] },
    status: LegendaryEventAnnotationStatus
  ) => {
    const undo = undoOf(
      laneId,
      battle.index,
      notClearedObjectiveIds(battle.cleared),
      "battle"
    )
    void markBattle(laneId, battle, status)
    return undo
  }

  return {
    enabled,
    annotations: query.data?.annotations,
    markCell,
    markBattle,
    markToken,
    markTokenWithUndo,
    markBattleWithUndo,
  }
}
