import { useSyncExternalStore } from "react"
import type { QueryClient } from "@tanstack/react-query"

import { localDataKeys } from "./use-local-data"

/** Local read failures sent together: which reads failed (`catalog:raids`, `player:characters`,
 *  `composite:<name>`) and the error names they failed with, in the same order. */
type LocalReadFailureBatch = {
  reads: string[]
  errorNames: string[]
}

/** Where local-data diagnostics go; the analytics identity owner registers one while the user is
 *  identified (as it does for `reportError`), so nothing here imports analytics. */
export type LocalDataReporter = {
  readFailed: (batch: LocalReadFailureBatch) => void
  reset: (event: LocalDataResetReport) => void
}

/** A reset of the device's local data: how the delete went, and how many local reads were failing
 *  when the user started it (0 when it came from somewhere other than a failure). */
export type LocalDataResetReport = {
  outcome: "deleted" | "blocked" | "stuck"
  failingReadCount: number
}

/** Failures that arrive within this window of the first one are sent as one batch: when the
 *  database breaks, every card on the page fails within a few milliseconds of each other. */
export const failureBatchWindowMs = 2000
/** At most this many batches per page load, so a page that keeps retrying a broken read can't
 *  flood the destination. */
export const maxFailureBatchesPerPageLoad = 5

let reporter: LocalDataReporter | null = null
// Reads failing right now, by read; a later success of the same read removes it.
let failing = new Map<string, string>()
const listeners = new Set<() => void>()
// Reads already sent this page load: a read that fails again (a Retry) is not sent twice.
const sentReads = new Set<string>()
let pending: { read: string; errorName: string }[] = []
let flushTimer: ReturnType<typeof setTimeout> | null = null
let batchesSent = 0
let watchedClient: QueryClient | null = null

function emit() {
  for (const listener of listeners) listener()
}

/** `["local", "catalog", "raids"]` → `catalog:raids`. A composite read keeps only its name: its
 *  other key parts are ids the diagnostics don't need. */
export function describeLocalRead(queryKey: readonly unknown[]): string {
  const [, source, name] = queryKey
  return `${String(source)}:${String(name)}`
}

function errorNameOf(error: unknown): string {
  if (typeof error === "object" && error !== null && "name" in error) {
    const { name } = error
    if (typeof name === "string" && name.length > 0) return name
  }
  return "Error"
}

function flush() {
  flushTimer = null
  if (!reporter || pending.length === 0) return
  if (batchesSent >= maxFailureBatchesPerPageLoad) {
    pending = []
    return
  }
  const batch = pending
  pending = []
  batchesSent++
  try {
    reporter.readFailed({
      reads: batch.map((entry) => entry.read),
      errorNames: batch.map((entry) => entry.errorName),
    })
  } catch {
    // Reporting is best effort.
  }
}

/** Records a local read that failed (after its own retry): it counts as failing until the same
 *  read succeeds, and is reported once per page load, batched with its neighbours. */
export function recordLocalReadFailure(read: string, error: unknown) {
  const errorName = errorNameOf(error)
  if (failing.get(read) !== errorName) {
    failing = new Map(failing).set(read, errorName)
    emit()
  }
  if (sentReads.has(read)) return
  sentReads.add(read)
  pending.push({ read, errorName })
  flushTimer ??= setTimeout(flush, failureBatchWindowMs)
}

/** Records a local read that succeeded: it no longer counts as failing. */
export function recordLocalReadSuccess(read: string) {
  if (!failing.has(read)) return
  failing = new Map(failing)
  failing.delete(read)
  emit()
}

function isLocalRead(queryKey: readonly unknown[]): boolean {
  return queryKey[0] === localDataKeys.all[0]
}

/** Follows every local read of the app's query client, recording failures and recoveries.
 *  Returns the unsubscribe. */
export function watchLocalReadFailures(queryClient: QueryClient): () => void {
  watchedClient = queryClient
  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated") return
    const queryKey = event.query.queryKey as readonly unknown[]
    if (!isLocalRead(queryKey)) return
    const read = describeLocalRead(queryKey)
    if (event.action.type === "error") {
      recordLocalReadFailure(read, event.action.error)
    } else if (event.action.type === "success") {
      recordLocalReadSuccess(read)
    }
  })
}

/** Re-issues every local read that is currently failed (a Retry for views that hold no read of
 *  their own, such as Home's cards). */
export function retryFailedLocalReads() {
  void watchedClient?.refetchQueries({
    queryKey: localDataKeys.all,
    predicate: (query) => query.state.status === "error",
  })
}

/** Registers (or clears, with `null`) where local-data diagnostics are reported. Failures recorded
 *  before a reporter exists (startup reads fail before the user is identified) are sent once one
 *  registers. */
export function setLocalDataReporter(next: LocalDataReporter | null) {
  reporter = next
  if (next && pending.length > 0 && flushTimer === null) {
    flushTimer = setTimeout(flush, failureBatchWindowMs)
  }
}

/** Reports a reset of the device's local data. */
export function reportLocalDataReset(outcome: LocalDataResetReport["outcome"]) {
  try {
    reporter?.reset({ outcome, failingReadCount: failing.size })
  } catch {
    // Reporting is best effort.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const hasFailures = () => failing.size > 0

/** Whether any local read is failing right now. Views whose error can come from the server too
 *  (Home's raids card) offer the local-data recovery only then. */
export function useLocalReadFailing(): boolean {
  return useSyncExternalStore(subscribe, hasFailures, hasFailures)
}

/** Test-only: forget everything recorded. */
export function resetLocalReadFailures() {
  reporter = null
  failing = new Map()
  sentReads.clear()
  pending = []
  if (flushTimer !== null) clearTimeout(flushTimer)
  flushTimer = null
  batchesSent = 0
  watchedClient = null
  emit()
}
