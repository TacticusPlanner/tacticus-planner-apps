import type {
  EventEntryViewModel,
  EventLane,
  EventPhase,
  EventsAgenda,
  EventsCalendarDay,
  EventsCalendarDayEntry,
  EventsCalendarView,
  EventsCalendarWeek,
  PositionedEventEntry,
  RawEventDefinition,
  RawEventsCalendarEntry,
} from "./events-calendar.types"
import { firstDifference } from "@/shared/lib"

// Local-calendar-date formatting (not `.toISOString()`, which converts to UTC first and would mislabel
// the date for any timezone ahead of UTC — e.g. local midnight Aug 9 in UTC+10 is Aug 8 in UTC).
export function toIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

/** Inverse of `toIsoDate` — parses a "yyyy-MM-dd" date key back into a local-midnight Date. */
export function parseLocalDate(isoDate: string): Date {
  // Missing parts stay NaN, so a malformed key still yields an Invalid Date.
  const [year = NaN, month = NaN, day = NaN] = isoDate.split("-").map(Number)
  return new Date(year, month - 1, day)
}

/**
 * Adds `days` local calendar days to `date` via `setDate`, not raw millisecond arithmetic — a local day
 * isn't always exactly 24h (DST spring-forward/fall-back days are 23h/25h), so `+ days * DAY_MS` can land
 * on the wrong side of local midnight and either mis-bucket an entry or make a "week" span 6 or 8 days.
 */
export function addLocalDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

/** Local midnight of `date`. */
function startOfLocalDay(date: Date): Date {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  return start
}

/** Local midnight of the week's first day on or before `date` (the month grid's first column).
 *  `firstDayOfWeek` is numbered like `Date#getDay` (0 = Sunday, 1 = Monday …). */
function startOfLocalWeek(date: Date, firstDayOfWeek: number): Date {
  const start = startOfLocalDay(date)
  return addLocalDays(start, -((start.getDay() - firstDayOfWeek + 7) % 7))
}

export type EventsCalendarRange = {
  /** The period the view is about: one day, 7 days from today's offset, or one calendar month. */
  rangeStart: Date
  rangeEnd: Date
  /** The days the grid draws: the range itself for a day or a week, whole weeks (from the device's first day of the week) for a month. */
  gridStart: Date
  gridEnd: Date
}

/**
 * The visible window for `view`, `offset` steps (days, weeks or months) away from `today`. The day view
 * is one local day; the week view is a rolling 7 days starting today; the month view is the calendar
 * month, padded out to whole weeks.
 */
export function resolveEventsCalendarRange(
  view: EventsCalendarView,
  offset: number,
  today: Date,
  /** The device's first day of the week, numbered like `Date#getDay`; Monday by default. */
  firstDayOfWeek = 1
): EventsCalendarRange {
  if (view === "day" || view === "week") {
    const length = view === "day" ? 1 : 7
    const rangeStart = addLocalDays(startOfLocalDay(today), offset * length)
    const rangeEnd = addLocalDays(rangeStart, length)
    return { rangeStart, rangeEnd, gridStart: rangeStart, gridEnd: rangeEnd }
  }

  const rangeStart = new Date(today.getFullYear(), today.getMonth() + offset, 1)
  const rangeEnd = new Date(
    today.getFullYear(),
    today.getMonth() + offset + 1,
    1
  )
  return {
    rangeStart,
    rangeEnd,
    gridStart: startOfLocalWeek(rangeStart, firstDayOfWeek),
    // The first week day on or after the month's end.
    gridEnd: startOfLocalWeek(addLocalDays(rangeEnd, 6), firstDayOfWeek),
  }
}

/** Every calendar date (local) from `rangeStart` (inclusive) to `rangeEnd` (exclusive). */
function buildDateRange(rangeStart: Date, rangeEnd: Date): Date[] {
  const dates: Date[] = []
  let cursor = new Date(rangeStart)

  while (cursor < rangeEnd) {
    dates.push(cursor)
    cursor = addLocalDays(cursor, 1)
  }

  return dates
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000
const SEVEN_DAYS_MS = 7 * ONE_DAY_MS

/**
 * Whether `entry` should be considered part of the local window `[windowStartMs, windowEndMs)` — used
 * both for a single calendar day and for the whole visible range, so a sub-24h entry's membership test
 * is identical at every granularity (see below). Multi-day entries use a standard overlap test. Entries
 * lasting a day or less (e.g. the weekly Double XP/Double Gold modifiers, anchored at UTC midnight) are
 * instead attributed only to the window containing their `startUtc` — for any viewer whose UTC offset
 * isn't zero, a UTC-midnight-anchored 24h window can cross local midnight, which would otherwise smear a
 * single-day event across two local day-columns (or, at the whole-range granularity, let an entry whose
 * real local day falls just *before* the visible range sneak in via a few hours of overlap spillover and
 * then fail every per-day membership test, leaving it with no valid day-column to render in).
 */
function entryOccupiesWindow(
  entry: { startUtc: string; endUtc: string },
  windowStartMs: number,
  windowEndMs: number
): boolean {
  const startMs = Date.parse(entry.startUtc)
  const endMs = Date.parse(entry.endUtc)

  if (endMs - startMs <= ONE_DAY_MS) {
    return startMs >= windowStartMs && startMs < windowEndMs
  }

  return startMs < windowEndMs && endMs > windowStartMs
}

/**
 * A Fixed-recurrence definition's ordinal number (season, event number, ...) at `entry`, derived from
 * how many `intervalDays` steps separate its `startUtc` from the definition's own `anchorUtc` plus the
 * definition's known ordinal at that anchor — read from `config[configKey]` (e.g. Battle Pass's
 * `seasonNumberAtAnchor` is 40, Campaign Event's `eventNumberAtAnchor` is 15). Applies to every slot,
 * projected or authored, so the number always shows without needing it re-authored on every occurrence.
 * `configKey` lets the same math back two visually distinct fields (`derivedSeasonNumber` reads "Season
 * N"; `derivedEventNumber` reads as a bare number, "Campaign Event N") without duplicating this logic.
 */
function deriveOrdinalFromAnchor(
  entry: RawEventsCalendarEntry,
  definition: RawEventDefinition | undefined,
  configKey: string
): number | undefined {
  if (!definition || definition.recurrence.kind !== "Fixed") {
    return undefined
  }

  const { intervalDays, anchorUtc } = definition.recurrence
  if (intervalDays === null || intervalDays <= 0 || !anchorUtc) {
    return undefined
  }

  // anchorUtc's schema only guarantees it's a non-null string, not a parseable date — an invalid value
  // here would otherwise silently propagate as a "Season NaN" suffix instead of just omitting the number.
  const anchorMs = Date.parse(anchorUtc)
  if (!Number.isFinite(anchorMs)) {
    return undefined
  }

  const config = definition.config
  const numberAtAnchor =
    typeof config === "object" && config !== null && configKey in config
      ? (config as Record<string, unknown>)[configKey]
      : undefined
  if (typeof numberAtAnchor !== "number") {
    return undefined
  }

  const intervalMs = intervalDays * 24 * 60 * 60 * 1000
  const slotsSinceAnchor = Math.round(
    (Date.parse(entry.startUtc) - anchorMs) / intervalMs
  )

  return numberAtAnchor + slotsSinceAnchor
}

function configNumber(
  definition: RawEventDefinition | undefined,
  key: string
): number | undefined {
  const config = definition?.config
  const value =
    typeof config === "object" && config !== null
      ? (config as Record<string, unknown>)[key]
      : undefined
  return typeof value === "number" && value > 0 ? value : undefined
}

const ONE_HOUR_MS = 60 * 60 * 1000

/**
 * A Guild War season's wars, each a preparation window then a war window, read from the definition's
 * `warsPerSeason`, `preparationPhaseHours` and `activeFightingPhaseHours` (and `warIntervalHours` when
 * a gap follows each war; it defaults to preparation + war). The first war's preparation opens
 * `firstWarPreparationBonusHours` early (the game's longer first preparation), so it can run before
 * the season's listed start. Clipped to the season's own end.
 */
export function deriveGuildWarPhases(
  entry: Pick<RawEventsCalendarEntry, "startUtc" | "endUtc">,
  definition: RawEventDefinition | undefined
): EventPhase[] {
  if (definition?.type !== "GuildWarSeason") return []
  const wars = configNumber(definition, "warsPerSeason")
  const preparationHours = configNumber(definition, "preparationPhaseHours")
  const warHours = configNumber(definition, "activeFightingPhaseHours")
  if (
    wars === undefined ||
    wars <= 0 ||
    preparationHours === undefined ||
    preparationHours <= 0 ||
    warHours === undefined ||
    warHours <= 0
  )
    return []
  const intervalHours =
    configNumber(definition, "warIntervalHours") ?? preparationHours + warHours
  const firstBonusHours = Math.max(
    configNumber(definition, "firstWarPreparationBonusHours") ?? 0,
    0
  )

  const seasonStartMs = Date.parse(entry.startUtc)
  const seasonEndMs = Date.parse(entry.endUtc)
  const phases: EventPhase[] = []
  for (let war = 1; war <= wars; war++) {
    const preparationStartMs =
      seasonStartMs + (war - 1) * intervalHours * ONE_HOUR_MS
    const warStartMs = preparationStartMs + preparationHours * ONE_HOUR_MS
    const warEndMs = Math.min(warStartMs + warHours * ONE_HOUR_MS, seasonEndMs)
    if (preparationStartMs >= seasonEndMs) break
    const opensMs =
      war === 1
        ? preparationStartMs - firstBonusHours * ONE_HOUR_MS
        : preparationStartMs
    phases.push({
      kind: "preparation",
      war,
      startUtc: new Date(opensMs).toISOString(),
      endUtc: new Date(Math.min(warStartMs, seasonEndMs)).toISOString(),
    })
    if (warStartMs < seasonEndMs) {
      phases.push({
        kind: "war",
        war,
        startUtc: new Date(warStartMs).toISOString(),
        endUtc: new Date(warEndMs).toISOString(),
      })
    }
  }
  return phases
}

function toViewModel(
  entry: RawEventsCalendarEntry,
  definitionsById: ReadonlyMap<string, RawEventDefinition>,
  nowMs: number
): EventEntryViewModel {
  const startMs = Date.parse(entry.startUtc)
  const endMs = Date.parse(entry.endUtc)
  const definition = definitionsById.get(entry.definitionId)

  return {
    key: `${entry.occurrenceId ?? "projected"}::${entry.definitionId}::${entry.startUtc}`,
    definitionId: entry.definitionId,
    definitionType: definition?.type,
    occurrenceId: entry.occurrenceId,
    confirmed: entry.confirmed,
    startUtc: entry.startUtc,
    endUtc: entry.endUtc,
    parameters: entry.parameters,
    isActiveNow: startMs <= nowMs && nowMs < endMs,
    isPast: endMs <= nowMs,
    phases: deriveGuildWarPhases(entry, definition),
    // An occurrence's own authored season wins over the anchor-derived one.
    derivedSeasonNumber:
      (typeof entry.parameters?.season === "number"
        ? entry.parameters.season
        : undefined) ??
      deriveOrdinalFromAnchor(entry, definition, "seasonNumberAtAnchor"),
    derivedEventNumber: deriveOrdinalFromAnchor(
      entry,
      definition,
      "eventNumberAtAnchor"
    ),
  }
}

function isRecurringOneDayModifier(
  entry: EventEntryViewModel,
  definition: RawEventDefinition | undefined
): boolean {
  return (
    definition?.recurrence.kind === "Fixed" &&
    Date.parse(entry.endUtc) - Date.parse(entry.startUtc) <= ONE_DAY_MS
  )
}

function mobileDayEntryPriority(
  entry: EventEntryViewModel,
  definitionsById: ReadonlyMap<string, RawEventDefinition>
): number {
  const durationMs = Date.parse(entry.endUtc) - Date.parse(entry.startUtc)

  if (durationMs > SEVEN_DAYS_MS) return 2
  if (
    isRecurringOneDayModifier(entry, definitionsById.get(entry.definitionId))
  ) {
    return 1
  }

  return 0
}

function compareMobileDayEntries(
  a: EventEntryViewModel,
  b: EventEntryViewModel,
  definitionsById: ReadonlyMap<string, RawEventDefinition>
): number {
  const priorityDifference =
    mobileDayEntryPriority(a, definitionsById) -
    mobileDayEntryPriority(b, definitionsById)
  if (priorityDifference !== 0) return priorityDifference

  return firstDifference(
    Date.parse(a.startUtc) - Date.parse(b.startUtc),
    a.key.localeCompare(b.key)
  )
}

function toDayEntry(
  entry: EventEntryViewModel,
  dayStartMs: number,
  dayEndMs: number
): EventsCalendarDayEntry {
  const startMs = Date.parse(entry.startUtc)
  const endMs = Date.parse(entry.endUtc)
  const isMultiDay = endMs - startMs > ONE_DAY_MS

  return {
    ...entry,
    isOccurrenceStart:
      isMultiDay && startMs >= dayStartMs && startMs < dayEndMs,
    isOccurrenceEnd: isMultiDay && endMs > dayStartMs && endMs <= dayEndMs,
  }
}

/**
 * Every raw entry overlapping `[rangeStart, rangeEnd)`, resolved to a view model and sorted by start
 * time — the shared first step behind both `buildEventsCalendarDays` (bucketed per day) and
 * `buildEventsCalendarLanes` (packed into Gantt-style rows), so a day window ⊆ the full range means
 * filtering here first and re-filtering per day below is equivalent to filtering per day directly.
 */
function collectVisibleEntries(
  entries: readonly RawEventsCalendarEntry[],
  definitionsById: ReadonlyMap<string, RawEventDefinition>,
  rangeStart: Date,
  rangeEnd: Date,
  now: Date
): EventEntryViewModel[] {
  const rangeStartMs = rangeStart.getTime()
  const rangeEndMs = rangeEnd.getTime()
  const nowMs = now.getTime()

  return entries
    .filter((entry) => entryOccupiesWindow(entry, rangeStartMs, rangeEndMs))
    .map((entry) => toViewModel(entry, definitionsById, nowMs))
    .toSorted((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc))
}

/**
 * Groups already-fetched, already-deduped calendar entries (see `selectUpcomingEvents`) into one
 * day-bucket per visible date, mirroring the backend's own date-membership rule (start inclusive, end
 * exclusive) so a multi-day entry appears under every date it spans in this range, same as
 * `events-calendar`'s own server-side date expansion.
 */
export function buildEventsCalendarDays(
  entries: readonly RawEventsCalendarEntry[],
  definitionsById: ReadonlyMap<string, RawEventDefinition>,
  rangeStart: Date,
  rangeEnd: Date,
  now: Date
): EventsCalendarDay[] {
  const visible = collectVisibleEntries(
    entries,
    definitionsById,
    rangeStart,
    rangeEnd,
    now
  )

  return buildDateRange(rangeStart, rangeEnd).map((date) => {
    const dayStartMs = date.getTime()
    const dayEndMs = addLocalDays(date, 1).getTime()

    const dayEntries = visible
      .filter((entry) => entryOccupiesWindow(entry, dayStartMs, dayEndMs))
      .map((entry) => toDayEntry(entry, dayStartMs, dayEndMs))
      .toSorted((a, b) => compareMobileDayEntries(a, b, definitionsById))

    return { date: toIsoDate(date), entries: dayEntries }
  })
}

/**
 * Mobile's agenda over the per-day buckets (home-events-calendar): an event that began before the
 * visible range is listed once under "Ongoing" (soonest end first) instead of under every day it spans.
 * Each day then keeps only its one-day entries and the multi-day occurrences that start or end on it,
 * so a 7-day event shows on its first and last day, not on all seven. Days left empty are dropped.
 */
export function buildEventsAgenda(
  days: readonly EventsCalendarDay[],
  rangeStart: Date
): EventsAgenda {
  const rangeStartMs = rangeStart.getTime()
  const ongoing = new Map<string, EventEntryViewModel>()
  for (const day of days) {
    for (const entry of day.entries) {
      const startMs = Date.parse(entry.startUtc)
      const isMultiDay = Date.parse(entry.endUtc) - startMs > ONE_DAY_MS
      if (isMultiDay && startMs < rangeStartMs) ongoing.set(entry.key, entry)
    }
  }

  return {
    ongoing: [...ongoing.values()].toSorted((a, b) =>
      firstDifference(
        Date.parse(a.endUtc) - Date.parse(b.endUtc),
        a.key.localeCompare(b.key)
      )
    ),
    days: days
      .map((day) => ({
        date: day.date,
        entries: day.entries.filter(
          (entry) =>
            Date.parse(entry.endUtc) - Date.parse(entry.startUtc) <=
              ONE_DAY_MS ||
            entry.isOccurrenceStart ||
            entry.isOccurrenceEnd
        ),
      }))
      .filter((day) => day.entries.length > 0),
  }
}

/**
 * The same visible entries as `buildEventsCalendarDays`, but packed into Gantt-style lanes for the
 * desktop grid: each entry gets a `startColumn`/`span` (1-indexed, in day-columns of the visible range)
 * computed via the exact same day-membership test as the day buckets above (so a bar's edges always
 * line up with the day-header columns, including on DST transition days). Lane assignment is greedy —
 * sort by start column then by longest-first, and place each entry in the first lane whose last entry
 * doesn't overlap it, else open a new lane — which keeps same-day entries stacked in as few rows as the
 * overlap structure allows, same as the reference calendars.
 */
const RAID_TRACK_TYPES = new Set(["GuildRaidSeason", "GuildRaidBreak"])

/**
 * `ms` as a position in day columns from the range start: the column's index plus how far into that
 * local day it falls (0 to `dates.length`, clamped). Measured per local day, so DST days stay aligned.
 */
function fractionalDayOffset(ms: number, dates: readonly Date[]): number {
  for (const [index, date] of dates.entries()) {
    const dayStartMs = date.getTime()
    const dayEndMs = addLocalDays(date, 1).getTime()
    if (ms < dayStartMs) return index
    if (ms < dayEndMs)
      return index + (ms - dayStartMs) / (dayEndMs - dayStartMs)
  }
  return dates.length
}

export function buildEventsCalendarLanes(
  entries: readonly RawEventsCalendarEntry[],
  definitionsById: ReadonlyMap<string, RawEventDefinition>,
  rangeStart: Date,
  rangeEnd: Date,
  now: Date
): EventLane[] {
  const visible = collectVisibleEntries(
    entries,
    definitionsById,
    rangeStart,
    rangeEnd,
    now
  )
  const dateRange = buildDateRange(rangeStart, rangeEnd)

  const positioned: PositionedEventEntry[] = visible
    .map((entry) => {
      let startColumn = 0
      let endColumn = 0

      dateRange.forEach((date, index) => {
        const dayStartMs = date.getTime()
        const dayEndMs = addLocalDays(date, 1).getTime()
        if (entryOccupiesWindow(entry, dayStartMs, dayEndMs)) {
          if (startColumn === 0) {
            startColumn = index + 1
          }
          endColumn = index + 2
        }
      })

      return {
        ...entry,
        startColumn,
        span: endColumn - startColumn,
        startOffset: fractionalDayOffset(Date.parse(entry.startUtc), dateRange),
        endOffset: fractionalDayOffset(Date.parse(entry.endUtc), dateRange),
        barStartMs: dateRange[startColumn - 1]?.getTime() ?? 0,
        barEndMs: addLocalDays(
          dateRange[Math.max(endColumn - 2, 0)] ?? rangeStart,
          1
        ).getTime(),
      }
    })
    // `collectVisibleEntries` and the per-day window test above use the same membership rule, so every
    // visible entry should land on exactly one day-column — this only guards against a degenerate
    // startColumn 0/span 0 (which CSS grid would otherwise silently render at column 1) if that
    // invariant is ever broken by a future change.
    .filter((entry) => entry.span > 0)

  // Guild Raid seasons and the breaks between them share one row, placed by time: a season, its
  // break and the next season meet mid-day, so day columns alone would stack them on separate rows.
  const raidTrack = positioned
    .filter((entry) => RAID_TRACK_TYPES.has(entry.definitionType ?? ""))
    .toSorted((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc))
  const sortedForPacking = positioned
    .filter((entry) => !RAID_TRACK_TYPES.has(entry.definitionType ?? ""))
    .toSorted((a, b) =>
      firstDifference(a.startColumn - b.startColumn, b.span - a.span)
    )

  const lanes: {
    entries: PositionedEventEntry[]
    lastColumn: number
    timed?: boolean
  }[] = []
  if (raidTrack.length > 0) {
    lanes.push({ entries: raidTrack, lastColumn: Infinity, timed: true })
  }
  for (const entry of sortedForPacking) {
    const lane = lanes.find(
      (candidate) => candidate.lastColumn <= entry.startColumn
    )
    if (lane) {
      lane.entries.push(entry)
      lane.lastColumn = entry.startColumn + entry.span
    } else {
      lanes.push({
        entries: [entry],
        lastColumn: entry.startColumn + entry.span,
      })
    }
  }

  return lanes.map(({ entries: laneEntries, timed }) =>
    timed ? { entries: laneEntries, timed } : { entries: laneEntries }
  )
}

/** The month grid: one row per week from `gridStart`, each with its own Gantt lanes. */
export function buildEventsCalendarWeeks(
  entries: readonly RawEventsCalendarEntry[],
  definitionsById: ReadonlyMap<string, RawEventDefinition>,
  gridStart: Date,
  gridEnd: Date,
  now: Date
): EventsCalendarWeek[] {
  const weeks: EventsCalendarWeek[] = []
  for (
    let weekStart = gridStart;
    weekStart < gridEnd;
    weekStart = addLocalDays(weekStart, 7)
  ) {
    const weekEnd = addLocalDays(weekStart, 7)
    weeks.push({
      days: buildEventsCalendarDays(
        entries,
        definitionsById,
        weekStart,
        weekEnd,
        now
      ),
      lanes: buildEventsCalendarLanes(
        entries,
        definitionsById,
        weekStart,
        weekEnd,
        now
      ),
    })
  }
  return weeks
}

const GUILD_RAID_BREAK_ID = "guild-raid-break"

const guildRaidBreakDefinition: RawEventDefinition = {
  id: GUILD_RAID_BREAK_ID,
  type: "GuildRaidBreak",
  recurrence: {
    kind: "None",
    intervalDays: null,
    durationDays: null,
    anchorUtc: null,
  },
  config: null,
}

/**
 * Adds a "Guild Raid break" entry after every Guild Raid season: from the season's end until the next
 * season starts, one `intervalDays` after this one (the gap between `durationDays` and `intervalDays`).
 * A break is as tentative as the season it follows.
 */
export function withGuildRaidBreaks(
  entries: readonly RawEventsCalendarEntry[],
  definitionsById: ReadonlyMap<string, RawEventDefinition>
): {
  entries: RawEventsCalendarEntry[]
  definitionsById: ReadonlyMap<string, RawEventDefinition>
} {
  const breaks: RawEventsCalendarEntry[] = []
  for (const entry of entries) {
    const definition = definitionsById.get(entry.definitionId)
    if (
      definition?.type !== "GuildRaidSeason" ||
      definition.recurrence.kind !== "Fixed" ||
      definition.recurrence.intervalDays === null ||
      definition.recurrence.intervalDays <= 0
    ) {
      continue
    }
    const breakStartMs = Date.parse(entry.endUtc)
    const breakEndMs =
      Date.parse(entry.startUtc) +
      definition.recurrence.intervalDays * ONE_DAY_MS
    if (!(breakEndMs > breakStartMs)) continue
    breaks.push({
      occurrenceId: null,
      definitionId: GUILD_RAID_BREAK_ID,
      confirmed: entry.confirmed,
      startUtc: entry.endUtc,
      endUtc: new Date(breakEndMs).toISOString(),
      parameters: null,
    })
  }
  if (breaks.length === 0) return { entries: [...entries], definitionsById }

  const withBreak = new Map(definitionsById)
  withBreak.set(GUILD_RAID_BREAK_ID, guildRaidBreakDefinition)
  return { entries: [...entries, ...breaks], definitionsById: withBreak }
}
