import type { MaterialPlanEstimate } from "@/entities/goal-farming"
import { PlannedMaterialDetails } from "@/features/daily-raids"
import { LockedNodesOf, useGoalCatalog } from "@/features/goal-planning"

import { goalResourceVisual } from "../../model/shared/goal-resource-visual"
import { GoalResourceIcon } from "./goal-resource-icon"

/**
 * A plan resource's icon that opens where to get it (the same material details as Raids, with each
 * locked node's distance), reading the project's plan run only once opened. An upgrade the catalog
 * doesn't know yet keeps the plain icon. `plan`: see `PlannedMaterialDetails`.
 */
export function GoalResourceDetails({
  resourceId,
  label,
  projectId,
  plan,
  size,
}: {
  resourceId: string
  label: string
  projectId: string | null
  plan?: MaterialPlanEstimate | null
  size?: "icon-lg" | "icon-2xl"
}) {
  const { upgradesById } = useGoalCatalog()
  const visual = goalResourceVisual(resourceId, upgradesById)
  if (!visual) return <GoalResourceIcon resourceId={resourceId} size={size} />
  return (
    <PlannedMaterialDetails
      LockedNodes={LockedNodesOf}
      label={label}
      plan={plan}
      projectId={projectId}
      resourceId={resourceId}
      size={size}
      visual={visual}
    />
  )
}
