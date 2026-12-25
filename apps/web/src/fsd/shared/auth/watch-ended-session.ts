import type { QueryClient } from "@tanstack/react-query"

import { requestInteraction } from "./authentication"
import { isLeavingPage } from "./leaving-page"
import { SessionEndedError } from "./session-api"

/** Starts the one automatic sign-in redirect as soon as any query or mutation finds that the session
 *  has ended (spec: sign-in-sessions). Returns a function that stops watching. */
export function watchEndedSession(queryClient: QueryClient) {
  const onError = (error: unknown) => {
    // While signing out, the requests still under way find the session gone too.
    if (!(error instanceof SessionEndedError) || isLeavingPage()) return
    requestInteraction().catch((redirectError: unknown) => {
      console.warn("[auth] could not start the sign-in", redirectError)
    })
  }
  const stopQueries = queryClient.getQueryCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "error") {
      onError(event.action.error)
    }
  })
  const stopMutations = queryClient.getMutationCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "error") {
      onError(event.action.error)
    }
  })
  return () => {
    stopQueries()
    stopMutations()
  }
}
