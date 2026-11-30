import { useTranslation } from "react-i18next"
import { toast } from "@workspace/ui/lib/toast"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"

import { projectQueries, updateProjectOrder } from "@/entities/project"
import type { ProjectSummary } from "@/entities/project"
import { ApiError, apiIssue } from "@/shared/api"
import { applyProjectOrder } from "./project-order"

type ProjectList = { projects: ProjectSummary[] }

/**
 * Saves a new project list order (project-order). The move shows at once in every list that reads the
 * cached projects (Projects page, Goals project scope, Home); a failed save puts the previous order back,
 * and a stale one (a project created, archived or restored on another device) refetches the list. A
 * reorder changes no project's revision, so nothing else needs refreshing on success.
 */
export function useProjectOrder() {
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const queryClient = useQueryClient()
  const listKey = projectQueries.list().queryKey
  const mutation = useMutation({
    mutationFn: (projectIds: string[]) => updateProjectOrder({ projectIds }),
    onMutate: async (projectIds) => {
      await queryClient.cancelQueries({ queryKey: listKey })
      const previous = queryClient.getQueryData<ProjectList>(listKey)
      if (previous) {
        queryClient.setQueryData<ProjectList>(listKey, {
          ...previous,
          projects: applyProjectOrder(previous.projects, projectIds),
        })
      }
      return { previous }
    },
    onError: (error, _projectIds, context) => {
      if (context?.previous) {
        queryClient.setQueryData(listKey, context.previous)
      }
      const stale = apiIssue(
        error,
        "projectOrderSetMismatch",
        "projectOrderDuplicate"
      )
      if (stale) {
        void queryClient.invalidateQueries({ queryKey: listKey })
      }
      toast.error(
        stale
          ? t("goals.project.orderStale")
          : error instanceof ApiError
            ? error.message
            : t("goals.toasts.actionError")
      )
    },
  })

  /** Saves `projectIds`: every non-archived, non-default project in its new order. */
  const reorder = (projectIds: string[]) => {
    if (!isAuthenticated) return
    mutation.mutate(projectIds)
  }

  return { reorder, pending: mutation.isPending }
}
