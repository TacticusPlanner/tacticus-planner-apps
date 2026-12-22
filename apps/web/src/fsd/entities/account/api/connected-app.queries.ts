import { queryOptions } from "@tanstack/react-query"

import { getConnectRequest, getConnectedApps } from "./connected-app.api"
import { connectedAppKeys } from "./connected-app.keys"

export const connectedAppQueries = {
  list: () =>
    queryOptions({
      queryKey: connectedAppKeys.list(),
      queryFn: ({ signal }) => getConnectedApps(signal),
      // Apps connect outside this tab, so every opening of the list reads it again.
      staleTime: 0,
    }),
  request: (request: string) =>
    queryOptions({
      queryKey: connectedAppKeys.request(request),
      queryFn: ({ signal }) => getConnectRequest(request, signal),
    }),
}
