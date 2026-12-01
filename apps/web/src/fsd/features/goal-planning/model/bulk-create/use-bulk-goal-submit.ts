import { useState } from "react"
import { useTranslation } from "react-i18next"
import { useQueryClient } from "@tanstack/react-query"

import { createCombinedGoals, goalQueries } from "@/entities/goal"
import { projectQueries } from "@/entities/project"
import { useAnalyticsActions } from "@/shared/analytics"
import { useUnitName } from "@/shared/unit-name"

import { goalCreateErrorText } from "../goal-create-error"
import { bulkUnitKey } from "./bulk-goal-plan"
import type { BulkUnitPlan } from "./bulk-goal-plan"
import { sendBulkPlans } from "./bulk-goal-submit"
import type { BulkUnitStatus } from "./bulk-goal-submit"
import { runWithCleanup } from "@/shared/lib"

/** Where the bulk dialog was opened: Collection's select mode or a team on the Teams page. */
export type BulkGoalSource = "collection" | "team"

const CREATED_EVENT = {
  collection: "collection_bulk_goals_created",
  team: "team_bulk_goals_created",
} as const

/**
 * Creates the plans' goals one unit at a time, keeping each unit's status for the dialog. Retry
 * failed sends only the units whose request failed. Resolves to true when every unit sent was done.
 */
export function useBulkGoalSubmit(source: BulkGoalSource = "collection") {
  const { t } = useTranslation()
  const getUnitName = useUnitName()
  const queryClient = useQueryClient()
  const { captureEvent } = useAnalyticsActions()
  const [statuses, setStatuses] = useState<ReadonlyMap<string, BulkUnitStatus>>(
    () => new Map()
  )
  const [running, setRunning] = useState(false)

  const describeError = (error: unknown) =>
    goalCreateErrorText(t, error, getUnitName)

  const run = async (
    plans: readonly BulkUnitPlan[],
    projectIds: readonly string[],
    only?: ReadonlySet<string>
  ) => {
    setRunning(true)
    return runWithCleanup(
      async () => {
        const { sent, failed } = await sendBulkPlans({
          plans,
          projectIds,
          only,
          send: createCombinedGoals,
          describeError,
          onStatus: (key, status) =>
            setStatuses((previous) => new Map(previous).set(key, status)),
        })
        captureEvent({
          type: CREATED_EVENT[source],
          unitCount: sent.length,
          goalCount: sent.reduce((sum, plan) => sum + plan.specs.length, 0),
          failedUnitCount: failed,
        })
        return failed === 0
      },
      () => {
        void queryClient.invalidateQueries({ queryKey: goalQueries.lists() })
        void queryClient.invalidateQueries({
          queryKey: projectQueries.list().queryKey,
        })
        setRunning(false)
      }
    )
  }

  const failedKeys = new Set(
    [...statuses]
      .filter(([, status]) => status.status === "failed")
      .map(([key]) => key)
  )

  return {
    statuses,
    running,
    /** Whether a submit has started (the dialog then shows statuses, not the editor). */
    started: statuses.size > 0,
    failedCount: failedKeys.size,
    submit: (plans: readonly BulkUnitPlan[], projectIds: readonly string[]) =>
      run(plans, projectIds),
    retryFailed: (
      plans: readonly BulkUnitPlan[],
      projectIds: readonly string[]
    ) =>
      run(
        plans.filter((plan) => failedKeys.has(bulkUnitKey(plan.unit))),
        projectIds,
        failedKeys
      ),
    reset: () => setStatuses(new Map()),
  }
}
