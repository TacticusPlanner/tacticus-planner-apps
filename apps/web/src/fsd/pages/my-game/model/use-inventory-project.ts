import { useMemo } from "react"

import { useGlobalGoalPlan } from "@/entities/goal"
import { useProjects, useSelectedProjectId } from "@/entities/project"

/**
 * The project Inventory's needs are scoped to: the shared, remembered selection (Dailies, Schedule,
 * Insights), with the goal ids it narrows the plan to, or null for every goal ("All projects").
 * What the player holds never changes with it.
 */
export function useInventoryProject() {
  const projects = useProjects()
  const [projectId, setProjectId] = useSelectedProjectId(projects)
  const { entries } = useGlobalGoalPlan()
  const goalIds = useMemo(
    () =>
      projectId
        ? entries
            .filter((entry) => entry.goal.projectIds.includes(projectId))
            .map((entry) => entry.goal.goalId)
        : null,
    [entries, projectId]
  )
  return { projects: projects.projects, projectId, setProjectId, goalIds }
}
