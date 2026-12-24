import { useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "@workspace/ui/lib/toast"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"

import {
  createProject,
  deleteProject,
  isAtProjectLimit,
  isProjectLimitError,
  MAX_PROJECTS,
  updateProject,
  projectQueries,
} from "@/entities/project"
import type { ProjectSummary, ProjectTarget } from "@/entities/project"
import { goalQueries } from "@/entities/goal"
import { ApiError, apiErrorText, apiIssue } from "@/shared/api"
import { runCatching, runWithCleanup } from "@/shared/lib"

/**
 * Project-level mutations: create, save (name/description/color/status/target/raid order) and delete. Reordering goals is a
 * move on the account-wide order and lives in `features/goal-planning`; there is no bulk pause/resume
 * (project-management: "No bulk pause/resume on Projects"). Response-first (spec: client-data-freshness):
 * the returned project is written into the cached project list; nothing about goals changes, so no goal
 * read is refetched, and a 409 refetches the project list only.
 */
export function useProjectActions() {
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const queryClient = useQueryClient()
  const [pendingCount, setPendingCount] = useState(0)
  const pending = pendingCount > 0
  const mutation = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
  })

  /** Replaces the project in the cached list, or appends it when it is new. */
  const writeProject = (project: ProjectSummary) =>
    queryClient.setQueryData(
      projectQueries.list().queryKey,
      (current: { projects: ProjectSummary[] } | undefined) =>
        current && {
          ...current,
          projects: current.projects.some(
            (entry) => entry.projectId === project.projectId
          )
            ? current.projects.map((entry) =>
                entry.projectId === project.projectId ? project : entry
              )
            : [...current.projects, project],
        }
    )

  const run = async (action: () => Promise<ProjectSummary>) => {
    if (!isAuthenticated) {
      return false
    }

    setPendingCount((count) => count + 1)
    return runWithCleanup(
      async () => {
        return runCatching(
          async () => {
            writeProject((await mutation.mutateAsync(action)) as ProjectSummary)
            return true
          },
          (error) => {
            // A stale project revision carries the project as it stands: adopt it; refetch otherwise.
            const stale = apiIssue(
              error,
              "projectRevisionStale",
              "defaultProjectCannotBeArchived"
            )
            if (typeof stale?.current === "object" && stale.current !== null) {
              writeProject(stale.current as ProjectSummary)
            } else if (error instanceof ApiError && error.status === 409) {
              void queryClient.invalidateQueries({
                queryKey: projectQueries.list().queryKey,
              })
            }
            toast.error(
              isProjectLimitError(error)
                ? t("goals.limits.projectLimitReached", { max: MAX_PROJECTS })
                : apiErrorText(error, t("goals.toasts.actionError"))
            )
            return false
          }
        )
      },
      () => {
        setPendingCount((count) => Math.max(0, count - 1))
      }
    )
  }

  const create = async (
    name: string,
    description: string | null,
    color: string | null,
    target: ProjectTarget | null = null,
    raidOrder: ProjectSummary["raidOrder"] = "Account"
  ) => {
    if (!isAuthenticated) return null
    // At the cap the API refuses the create (projectLimitReached); the loaded list says so first.
    const loaded = queryClient.getQueryData<{ projects: ProjectSummary[] }>(
      projectQueries.list().queryKey
    )
    if (loaded && isAtProjectLimit(loaded.projects)) {
      toast.error(t("goals.limits.projectLimitReached", { max: MAX_PROJECTS }))
      return null
    }
    // Typed by assertion: assigned in the callback, so `ProjectSummary | null` must not narrow to null.
    let created = null as ProjectSummary | null
    const ok = await run(async () => {
      created = await createProject({
        name,
        description,
        color,
        target,
        raidOrder,
      })
      return created
    })
    if (ok) toast.success(t("goals.toasts.projectCreated"))
    return ok ? created : null
  }

  const save = async (
    project: ProjectSummary,
    changes: Pick<
      ProjectSummary,
      "name" | "description" | "color" | "status" | "target"
    > &
      Partial<Pick<ProjectSummary, "raidOrder">>
  ) => {
    if (!isAuthenticated) return false
    const ok = await run(() =>
      updateProject(project.projectId, {
        name: changes.name,
        description: changes.description,
        color: changes.color,
        status: changes.status,
        // The server clears an absent target, so archive and restore resend the current one.
        target: changes.target ?? null,
        // Absent for a project cached before it had an order; the server keeps what it has.
        raidOrder: changes.raidOrder,
        revision: project.revision,
      })
    )
    if (ok) toast.success(t("goals.toasts.projectUpdated"))
    return ok
  }

  /** Permanently deletes a custom project. Goals left in no other project move to the Default project, or are
   *  deleted with `deleteGoals`, server-side, so the project list and the goals are refetched. */
  const remove = async (project: ProjectSummary, deleteGoals = false) => {
    if (!isAuthenticated) return false
    setPendingCount((count) => count + 1)
    return runWithCleanup(
      async () => {
        return runCatching(
          async () => {
            await mutation.mutateAsync(() =>
              deleteProject(project.projectId, deleteGoals)
            )
            queryClient.setQueryData(
              projectQueries.list().queryKey,
              (current: { projects: ProjectSummary[] } | undefined) =>
                current && {
                  ...current,
                  projects: current.projects.filter(
                    (entry) => entry.projectId !== project.projectId
                  ),
                }
            )
            toast.success(t("goals.toasts.projectDeleted"))
            return true
          },
          (error) => {
            toast.error(apiErrorText(error, t("goals.toasts.actionError")))
            return false
          }
        )
      },
      () => {
        void queryClient.invalidateQueries({
          queryKey: projectQueries.all(),
        })
        void queryClient.invalidateQueries({ queryKey: goalQueries.all() })
        setPendingCount((count) => Math.max(0, count - 1))
      }
    )
  }

  return { create, save, remove, pending }
}
