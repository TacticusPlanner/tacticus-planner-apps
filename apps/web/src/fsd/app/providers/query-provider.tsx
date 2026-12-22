import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import { SERVER_DATA_STALE_TIME, watchApiErrors } from "@/shared/api"
import { watchEndedSession } from "@/shared/auth"
import {
  registerLocalDataQueryClient,
  watchLocalReadFailures,
} from "@/shared/local-data"

import { forgetGuildRaidDataOnGuildChange } from "./forget-guild-raid-data"

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnReconnect: false,
      refetchOnWindowFocus: false,
      retry: false,
      staleTime: SERVER_DATA_STALE_TIME,
    },
  },
})
registerLocalDataQueryClient(queryClient)
watchLocalReadFailures(queryClient)
forgetGuildRaidDataOnGuildChange(queryClient)
watchApiErrors(queryClient)
watchEndedSession(queryClient)

export function QueryProvider({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}
