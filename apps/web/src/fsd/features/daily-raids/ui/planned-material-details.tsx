import { useTranslation } from "react-i18next"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Pressable } from "@workspace/ui/components/pressable"

import type { MaterialPlanEstimate } from "@/entities/goal-farming"
import { DetailsOverlay } from "@/shared/ui"

import type { DailyRaidResourceVisual } from "../model/daily-raids.domain"
import { exhaustedBattleIdsOf } from "../model/material-details"
import type { MaterialDetailsSource } from "../model/material-details-context"
import { useDailyRaids } from "../model/use-daily-raids"
import {
  MaterialDetails,
  TodaysMaterialDetails,
  WithLockedNodes,
} from "./material-details"
import { ResourceIcon } from "./resource-icon"

/**
 * A material's icon outside the Raids pages (Plan > Insights): opens the same material details as
 * Raids, reading the project's plan run only once the details are open. `plan` replaces that run's
 * "In your plan" line, so the details agree with the page's own estimate (`null`: not in the plan;
 * left out: the run's own line). `size` is the icon's role: `icon-lg` in a list row (the default),
 * `icon-2xl` beside a multi-line row.
 */
export function PlannedMaterialDetails({
  projectId,
  resourceId,
  label,
  visual,
  LockedNodes,
  plan,
  size = "icon-lg",
}: {
  projectId: string | null
  resourceId: string
  label: string
  visual: DailyRaidResourceVisual
  LockedNodes?: MaterialDetailsSource["LockedNodes"]
  plan?: MaterialPlanEstimate | null
  size?: "icon-lg" | "icon-2xl"
}) {
  return (
    <DetailsOverlay
      testId={`material-details-${resourceId}-overlay`}
      title={label}
      tooltip={label}
      trigger={
        <Pressable
          aria-label={label}
          className="shrink-0 rounded-sm border-0 bg-transparent p-0"
        >
          <ResourceIcon label={label} size={size} visual={visual} />
        </Pressable>
      }
    >
      <PlannedMaterialDetailsBody
        LockedNodes={LockedNodes}
        plan={plan}
        projectId={projectId}
        resourceId={resourceId}
      />
    </DetailsOverlay>
  )
}

/** The details on their own, for a page that shows them in place (a goal's materials list opens them
 *  under the row) rather than in an overlay. */
export function PlannedMaterialDetailsBody({
  projectId,
  resourceId,
  LockedNodes,
  plan,
}: {
  projectId: string | null
  resourceId: string
  LockedNodes?: MaterialDetailsSource["LockedNodes"]
  plan?: MaterialPlanEstimate | null
}) {
  const { t } = useTranslation("dailies")
  const raids = useDailyRaids(projectId ?? undefined)
  if (raids.status === "loading") {
    return (
      <div
        aria-busy="true"
        className="grid gap-2"
        data-testid={`material-details-${resourceId}-loading`}
      >
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-48" />
      </div>
    )
  }
  // Nothing in the plan to raid (every goal paused, or covered by stock): the sources still hold.
  if (
    (raids.status === "no-goals" || raids.status === "no-farmable") &&
    raids.sourcesByResource
  ) {
    const sources = {
      sourcesByResource: raids.sourcesByResource,
      eligibleBattleIds: raids.eligibleBattleIds ?? new Set(),
      locationsByBattleId: raids.locationsByBattleId ?? new Map(),
      attemptsLeftByBattle: raids.attemptsLeftByBattle ?? new Map(),
      materialPlan: new Map(),
    }
    return (
      <WithLockedNodes resourceId={resourceId} source={{ LockedNodes }}>
        {(lockedNodes) => (
          <MaterialDetails
            cell={{ resourceId, owned: 0, target: 0, units: [], nodes: [] }}
            exhaustedBattleIds={exhaustedBattleIdsOf(sources)}
            lockedNodes={lockedNodes}
            plan={plan}
            raids={sources}
            testId={`material-details-${resourceId}`}
          />
        )}
      </WithLockedNodes>
    )
  }
  if (raids.status !== "ready") {
    return (
      <p className="text-sm text-muted-foreground">
        {t("materialDetails.unavailable")}
      </p>
    )
  }
  return (
    <TodaysMaterialDetails
      plan={plan}
      resourceId={resourceId}
      source={{ raids, LockedNodes }}
      testId={`material-details-${resourceId}`}
    />
  )
}
