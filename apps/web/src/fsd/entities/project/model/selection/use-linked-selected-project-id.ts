import { useEffect } from "react"
import { useSearchParams } from "react-router"

import {
  resolveSelectedProjectId,
  writeStoredProjectId,
} from "./selected-project"
import {
  projectListState,
  useSelectedProjectId,
} from "./use-selected-project-id"
import type { ProjectsRead } from "./use-selected-project-id"

/** The search parameter a link uses to open a project-scoped page on one project. */
const PROJECT_SEARCH_PARAM = "project"

/** `path` opened on one project: `projectScopedPath("/plan/insights", "p1")` is `/plan/insights?project=p1`. */
export function projectScopedPath(path: string, projectId: string): string {
  return `${path}?${new URLSearchParams({ [PROJECT_SEARCH_PARAM]: projectId }).toString()}`
}

/**
 * `useSelectedProjectId`, opened by a link: a `?project=<id>` in the URL (a project card's "Project
 * summary") becomes the shared, remembered selection, and leaves the URL so the page's own project
 * select owns the choice from then on. The linked project applies from the first render, so the page
 * never plans for the stored selection first.
 */
export function useLinkedSelectedProjectId(
  projectsRead: ProjectsRead
): [string | undefined, (projectId: string | undefined) => void] {
  const [searchParams, setSearchParams] = useSearchParams()
  const linked = searchParams.get(PROJECT_SEARCH_PARAM)
  const [selected, setSelected] = useSelectedProjectId(projectsRead)

  // Syncs the URL (an external system) into the stored selection, once per link.
  useEffect(() => {
    if (!linked) return
    writeStoredProjectId(linked)
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        next.delete(PROJECT_SEARCH_PARAM)
        return next
      },
      { replace: true }
    )
  }, [linked, setSearchParams])

  return [
    linked
      ? resolveSelectedProjectId(
          linked,
          projectsRead.projects,
          projectListState(projectsRead)
        )
      : selected,
    setSelected,
  ]
}
