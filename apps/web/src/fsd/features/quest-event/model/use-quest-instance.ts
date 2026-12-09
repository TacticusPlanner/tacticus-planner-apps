import { useMemo } from "react"
import type { EventsCalendarStorageModel } from "@workspace/game-catalog"
import { hasEventsCalendarSynced } from "@workspace/game-catalog/queries"

import {
  combineReadStates,
  useNow,
  useReadState,
  DAY_MS,
  MINUTE_MS,
} from "@/shared/lib"
import { toById, useCatalogDataset } from "@/shared/local-data"

import { selectQuestInstance } from "./quest-instance"
import type { QuestInstance } from "./quest-instance"
import { lastQuestHero, questSchedule } from "./quest-schedule"
import type { QuestScheduleEntry } from "./quest-schedule"

/** A quest lasts 3 days plus a 1-day claim window; reading a week back finds one still claimable. */
const LOOKBACK_DAYS = 7
const LOOKAHEAD_DAYS = 120

export type QuestInstanceState =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | {
      status: "ready"
      instance: QuestInstance<EventsCalendarStorageModel> | null
      /** The instant the selection was made at, for countdowns (render stays pure). */
      nowMs: number
      /** Each featured hero's run in the calendar (live, next, later or past), by start. */
      schedule: readonly QuestScheduleEntry[]
      /** With no quest running, claimable or announced: the featured hero of the quest that ended
       *  last (shown read-only, audit N1). Null otherwise or when none has ended. */
      lastHeroId: string | null
    }

function entriesAround(
  entries: readonly EventsCalendarStorageModel[],
  nowMs: number
) {
  const startMs = nowMs - LOOKBACK_DAYS * DAY_MS
  const endMs = nowMs + LOOKAHEAD_DAYS * DAY_MS
  return entries.filter(
    (entry) =>
      Date.parse(entry.startUtc) < endMs && Date.parse(entry.endUtc) > startMs
  )
}

/** The running Quest Event, else the one in its claim window, else the next one (design D2). */
export function useQuestInstance(): QuestInstanceState {
  // A coarse tick re-selects from the cached calendar across a phase boundary without a
  // reload; it pauses while the tab is hidden and catches up when shown.
  const nowMs = useNow(MINUTE_MS)
  const synced = useReadState(
    "events-calendar-synced",
    hasEventsCalendarSynced,
    []
  )
  const definitions = useCatalogDataset("event-definitions", toById)
  const calendar = useCatalogDataset("events-calendar")
  const read = useMemo(
    () => combineReadStates(synced, definitions, calendar),
    [synced, definitions, calendar]
  )

  return useMemo((): QuestInstanceState => {
    if (read.status === "error") return { status: "error", retry: read.retry }
    if (read.status === "loading") return { status: "loading" }
    const [isSynced, definitionsById, entries] = read.data
    if (!isSynced) return { status: "loading" }
    const instance = selectQuestInstance(
      entriesAround(entries, nowMs),
      definitionsById,
      nowMs
    )
    return {
      status: "ready",
      instance,
      nowMs,
      schedule: questSchedule(
        entries,
        definitionsById,
        nowMs,
        LOOKAHEAD_DAYS * DAY_MS
      ),
      lastHeroId: instance
        ? null
        : lastQuestHero(entries, definitionsById, nowMs),
    }
  }, [read, nowMs])
}

/** Whether a quest is running now (not claimable, not a preview), for the navigation's live
 *  indicator (never true while loading). */
export function useIsQuestLive(): boolean {
  const state = useQuestInstance()
  return state.status === "ready" && state.instance?.phase === "running"
}
