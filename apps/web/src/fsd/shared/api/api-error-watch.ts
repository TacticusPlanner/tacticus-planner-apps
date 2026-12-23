import type { QueryClient } from "@tanstack/react-query"

import { compareCodeUnits } from "../lib/compare"

import { ApiError } from "./api-client"

/** A failed API call that left a query or mutation in its error state, as analytics reports it. */
export type ShownApiError = {
  /** The route template without the `/api/v1` prefix (`/goals/{goalId}`), or `unknown` for a
   *  request that never got a response. */
  apiRoute: string
  /** The HTTP status, or 0 when the request never got a response (offline, blocked, timed out). */
  status: number
  /** The API's machine-readable failure kind, when it sent one. */
  issueCode: string | null
  /** The field paths a validation failure names (`goals[0].config.rank.start`), sorted. Paths only,
   *  never the values or messages. Empty when the API named none. */
  invalidFields: string[]
  kind: "query" | "mutation"
}

type Reporter = (error: ShownApiError) => void

let reporter: Reporter | null = null

/** Sets (or clears, with null) where shown API errors go. Errors with no reporter are dropped. */
export function setApiErrorReporter(next: Reporter | null) {
  reporter = next
}

/** The same route and status is reported at most once in this window, so a retry loop or an outage
 *  costs one event per minute rather than one per request. */
const REPEAT_WINDOW_MS = 60_000
const lastReportedAt = new Map<string, number>()

/** Test-only: forget which errors were reported. */
export function resetApiErrorWatch() {
  lastReportedAt.clear()
  reporter = null
}

/** Not reported: a sign-in failure, which the sign-in steps already report. */
const UNREPORTED_STATUSES = new Set([401])

export function toShownApiError(
  error: unknown,
  kind: ShownApiError["kind"]
): ShownApiError | null {
  if (error instanceof ApiError) {
    if (UNREPORTED_STATUSES.has(error.status)) return null
    return {
      apiRoute: error.route?.replace(/^\/api\/v1/, "") || "unknown",
      status: error.status,
      issueCode: error.issueCode ?? null,
      invalidFields: Object.keys(error.errors ?? {}).toSorted(compareCodeUnits),
      kind,
    }
  }
  // fetch rejects with a TypeError when the request gets no response at all.
  if (error instanceof TypeError) {
    return {
      apiRoute: "unknown",
      status: 0,
      issueCode: null,
      invalidFields: [],
      kind,
    }
  }
  return null
}

function report(error: ShownApiError, now: number) {
  if (!reporter) return
  const key = `${error.kind}:${error.apiRoute}:${error.status}`
  const last = lastReportedAt.get(key)
  if (last !== undefined && now - last < REPEAT_WINDOW_MS) return
  lastReportedAt.set(key, now)
  reporter(error)
}

/**
 * Reports API failures the page can show: a query that fails with no data to fall back on, and any
 * failed mutation. A background refetch that fails while earlier data stays on screen is not
 * reported. Returns a function that stops watching.
 */
export function watchApiErrors(
  queryClient: QueryClient,
  now = () => Date.now()
) {
  const stopQueries = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "error") return
    if (event.query.state.data !== undefined) return
    const shown = toShownApiError(event.action.error, "query")
    if (shown) report(shown, now())
  })
  const stopMutations = queryClient.getMutationCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "error") return
    const shown = toShownApiError(event.action.error, "mutation")
    if (shown) report(shown, now())
  })
  return () => {
    stopQueries()
    stopMutations()
  }
}
