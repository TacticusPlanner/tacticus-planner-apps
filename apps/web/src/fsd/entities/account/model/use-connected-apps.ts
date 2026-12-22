import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { answerConnectRequest, disconnectApp } from "../api/connected-app.api"
import { connectedAppQueries } from "../api/connected-app.queries"

export function useConnectedApps() {
  return useQuery(connectedAppQueries.list())
}

/** Disconnects an app and takes it off the cached list. */
export function useDisconnectApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: disconnectApp,
    onSuccess: (_, id) =>
      queryClient.setQueryData(connectedAppQueries.list().queryKey, (apps) =>
        apps?.filter((app) => app.id !== id)
      ),
  })
}

/** The request an app opened the planner with; data is null when it can no longer be answered. */
export function useConnectRequest(request: string) {
  return useQuery({
    ...connectedAppQueries.request(request),
    enabled: request !== "",
  })
}

/** Answers a request. A request that expired meanwhile becomes one that can't be answered. */
export function useAnswerConnectRequest(request: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (approve: boolean) =>
      answerConnectRequest({ request, approve }),
    onSuccess: (redirectUrl) => {
      if (redirectUrl === null) {
        queryClient.setQueryData(
          connectedAppQueries.request(request).queryKey,
          null
        )
      }
    },
  })
}
