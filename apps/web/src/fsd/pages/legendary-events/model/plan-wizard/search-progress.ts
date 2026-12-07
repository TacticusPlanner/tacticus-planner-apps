import type { RecommendUpgradesStep } from "./plan-upgrades"

/** How often the progress bar may re-render while the search runs. */
const SEARCH_PROGRESS_THROTTLE_MS = 250

/** How far the upgrade search is (spec: the search shows its progress). The search stops as soon
 *  as no upgrade gains, usually well before its cap, so neither the total nor the time left can be
 *  known: it shows the upgrade being looked for and how far that one is. */
interface SearchProgress {
  /** 0..1 through the candidates of the upgrade being looked for. */
  fraction: number
  /** The round being searched (1-based): the upgrade being looked for. */
  round: number
}

/** A store the progress bar subscribes to, so the search's many steps re-render only the bar,
 *  and at most once per `SEARCH_PROGRESS_THROTTLE_MS`. */
export interface SearchProgressStore {
  subscribe: (listener: () => void) => () => void
  get: () => SearchProgress | null
}

export interface SearchProgressTracker extends SearchProgressStore {
  /** A new search started (progress back to 0). */
  start: (nowMs: number) => void
  /** A step of the search; round steps are ignored. */
  report: (step: RecommendUpgradesStep, nowMs: number) => void
  /** The search ended or was cancelled. */
  stop: () => void
}

export function createSearchProgressTracker(
  throttleMs = SEARCH_PROGRESS_THROTTLE_MS
): SearchProgressTracker {
  const listeners = new Set<() => void>()
  let current: SearchProgress | null = null
  let notifiedMs = Number.NEGATIVE_INFINITY
  const set = (next: SearchProgress | null, nowMs: number) => {
    current = next
    notifiedMs = nowMs
    for (const listener of listeners) listener()
  }
  return {
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    get: () => current,
    start: (nowMs) => {
      set({ fraction: 0, round: 1 }, nowMs)
    },
    report: (step, nowMs) => {
      if (step.kind !== "progress" || current === null) return
      if (nowMs - notifiedMs < throttleMs) return
      // The step's fraction counts the whole cap; the bar shows the current round's share.
      const fraction = Math.min(
        1,
        Math.max(0, step.fraction * step.cap - (step.round - 1))
      )
      set({ fraction, round: step.round }, nowMs)
    },
    stop: () => {
      if (current !== null) set(null, Number.NEGATIVE_INFINITY)
    },
  }
}
