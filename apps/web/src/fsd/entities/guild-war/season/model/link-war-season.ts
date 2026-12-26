import type { EventsCalendarStorageModel } from "@workspace/game-catalog"

import { calendarSeasonId } from "./calendar-season"

type CalendarRow = Pick<
  EventsCalendarStorageModel,
  "definitionId" | "startUtc" | "endUtc" | "parameters"
>
type Season = { id: string; maps: readonly { boardId: string }[] }

/**
 * The season config of a war read from the game file: the season whose map pool holds every board
 * the war uses (the pools differ between seasons), the calendar's season at the war's start when
 * several or none do. Undefined when neither names a served season: the war is then not sent, as a
 * wrong season brings wrong zones, rarity caps and boards.
 */
export function linkWarSeasonId(
  boardIds: readonly string[],
  seasons: readonly Season[],
  calendar: readonly CalendarRow[],
  startsOnMs: number
): string | undefined {
  const fitting = seasons.filter((season) => {
    const pool = new Set(season.maps.map((map) => map.boardId))
    return boardIds.length > 0 && boardIds.every((id) => pool.has(id))
  })
  const [only] = fitting
  if (only && fitting.length === 1) return only.id
  const candidates = fitting.length > 0 ? fitting : seasons
  return calendarSeasonId(
    calendar,
    new Set(candidates.map((season) => season.id)),
    startsOnMs
  )
}
