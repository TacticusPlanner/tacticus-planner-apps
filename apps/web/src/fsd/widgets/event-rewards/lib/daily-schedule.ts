import { DAY_MS } from "@/shared/lib"

/** When an event's daily missions run: one a day, in served order, from `firstDay` of the event. */
export interface DailySchedule {
  /** The event's start (UTC ms); event days are counted from it. */
  startMs: number
  /** The 0-based event day the first daily mission runs on (a later shop week starts further in). */
  firstDay?: number
  now: number
}

export type DailyMissionState = "past" | "today" | "upcoming"

export interface DailyMissionDay {
  /** 1-based event day. */
  day: number
  /** The day's start (UTC ms). */
  dateMs: number
  state: DailyMissionState
}

/**
 * The event day each daily mission runs on. The game hands out one daily mission a day, in order
 * (`…_daily_01` on the first day), each lasting a day, so mission `i` runs on day `firstDay + i`.
 */
export function dailyMissionDays(
  count: number,
  { startMs, firstDay = 0, now }: DailySchedule
): DailyMissionDay[] {
  const today = Math.floor((now - startMs) / DAY_MS)
  return Array.from({ length: count }, (_, index) => {
    const dayIndex = firstDay + index
    let state: DailyMissionState = "upcoming"
    if (dayIndex < today) state = "past"
    else if (dayIndex === today) state = "today"
    return {
      day: dayIndex + 1,
      dateMs: startMs + dayIndex * DAY_MS,
      state,
    }
  })
}
