import { useSyncExternalStore } from "react"

import type { ProjectSummary } from "../types"
import type { ProjectListState } from "./selected-project"
import {
  readStoredProjectId,
  resolveSelectedProjectId,
  subscribeSelectedProject,
  writeStoredProjectId,
} from "./selected-project"

export type ProjectsRead = {
  projects: ProjectSummary[]
  fetchState: { status: "idle" | "error" | "success" }
  loading: boolean
}

/** Whether the project list a selection resolves against has loaded. */
export function projectListState(projectsRead: ProjectsRead): ProjectListState {
  if (projectsRead.fetchState.status === "success") return "ready"
  return projectsRead.loading ? "loading" : "unavailable"
}

/**
 * The shared, persisted project selection (see `selected-project.ts`) resolved against the loaded
 * project list from `useProjects()`. Every `ProjectSelect` that scopes a page by project should use
 * this, so the choice follows the player across pages and reloads.
 */
export function useSelectedProjectId(
  projectsRead: ProjectsRead
): [string | undefined, (projectId: string | undefined) => void] {
  const stored = useSyncExternalStore(
    subscribeSelectedProject,
    readStoredProjectId
  )
  return [
    resolveSelectedProjectId(
      stored,
      projectsRead.projects,
      projectListState(projectsRead)
    ),
    writeStoredProjectId,
  ]
}
