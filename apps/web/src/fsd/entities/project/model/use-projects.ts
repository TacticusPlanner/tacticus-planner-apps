import { useTranslation } from "react-i18next"
import { useQuery } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"

import { projectQueries } from "../api/project.queries"
import type { ProjectSummary } from "./types"
import { apiErrorText } from "@/shared/api"

type FetchState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; projects: ProjectSummary[] }

const NO_PROJECTS: ProjectSummary[] = []

export function useProjects() {
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const query = useQuery({
    ...projectQueries.list(),
    enabled: isAuthenticated,
  })
  const projects = query.data?.projects ?? NO_PROJECTS
  const defaultProject = projects.find((project) => project.isDefault)

  let fetchState: FetchState
  if (query.isError) {
    fetchState = {
      status: "error",
      message: apiErrorText(query.error, t("goals.loadError")),
    }
  } else if (query.data) {
    fetchState = { status: "success", projects }
  } else {
    fetchState = { status: "idle" }
  }

  return {
    fetchState,
    projects,
    defaultProjectId: defaultProject?.projectId,
    loading: isAuthenticated && query.isPending,
    /** The read failed with nothing cached: `projects` is empty, not the account's. */
    failed: isAuthenticated && query.isError && query.data === undefined,
    retry: () => {
      void query.refetch()
    },
  }
}
