import { safeStorage, storageKeys } from "@/shared/lib"

/**
 * What the event page last saw of an event's run while it was live (per account, in local storage).
 * Once a run ends the game no longer reports its token bucket and the plan has moved on to the next
 * run, so the run's summary (`legendary_event_run_completed`) reads these. One run per event; the
 * newest few events only.
 */
export interface RunMemory {
  run: number
  /** When this entry was last written; an old one belongs to another cycle of the event. */
  seenAtMs: number
  /** The run's end; null when it was only seen after it ended. */
  endMs: number | null
  /** The event points the plan forecast for the run's end when it first had one; null without. */
  forecastPoints: number | null
  /** The project target for this run at the last look that had one: by the run's end the project may
   *  already target the next run. */
  targetPoints: number | null
  /** The tokens held at the last sync the page saw during the run, and that sync's time. */
  tokens: number | null
  syncedAtMs: number | null
  /** The summary was sent from this browser. */
  reported: boolean
}

const STORAGE_KEY = storageKeys.userLegendaryEventRuns
const MAX_EVENTS = 5
/** Runs of one event are at least four weeks apart and a summary is sent within days of the end. */
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000

type RunMemoryByEvent = Record<string, RunMemory>

function loadAll(): RunMemoryByEvent {
  const raw = safeStorage.get(STORAGE_KEY)
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
      ? (parsed as RunMemoryByEvent)
      : {}
  } catch {
    return {}
  }
}

/** Whether the entry was stored: a browser that blocks site data or is out of quota drops it. */
function save(eventId: string, entry: RunMemory): boolean {
  const others = Object.entries(loadAll()).filter(([id]) => id !== eventId)
  // Written last, so the record's key order runs from least to most recently written.
  const kept = [...others, [eventId, entry] as const].slice(-MAX_EVENTS)
  return safeStorage.trySet(
    STORAGE_KEY,
    JSON.stringify(Object.fromEntries(kept))
  )
}

/** What was seen of this run, or undefined for another run or an earlier cycle of the event. */
export function runMemory(
  eventId: string,
  run: number,
  nowMs: number
): RunMemory | undefined {
  const entry = loadAll()[eventId]
  return entry?.run === run && nowMs - entry.seenAtMs < MAX_AGE_MS
    ? entry
    : undefined
}

/** Remembers the live run: the latest bucket, sync and target, and the first forecast it had. */
export function rememberLiveRun(
  eventId: string,
  seen: Pick<
    RunMemory,
    "run" | "forecastPoints" | "targetPoints" | "tokens" | "syncedAtMs"
  > & { endMs: number },
  nowMs: number
): void {
  const known = runMemory(eventId, seen.run, nowMs)
  save(eventId, {
    ...seen,
    forecastPoints: known?.forecastPoints ?? seen.forecastPoints,
    targetPoints: seen.targetPoints ?? known?.targetPoints ?? null,
    seenAtMs: nowMs,
    reported: false,
  })
}

/** Remembers that the run's summary was sent; false when this browser can't remember it. */
export function rememberRunReported(
  eventId: string,
  run: number,
  nowMs: number
): boolean {
  return save(eventId, {
    run,
    endMs: null,
    forecastPoints: null,
    targetPoints: null,
    tokens: null,
    syncedAtMs: null,
    ...runMemory(eventId, run, nowMs),
    seenAtMs: nowMs,
    reported: true,
  })
}
