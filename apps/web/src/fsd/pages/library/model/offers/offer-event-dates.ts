import type { OfferEvent, OfferEventGroup } from "./offer-events"

/** When an event runs (Unix ms, end exclusive). */
type EventWindow = { startMs: number; endMs: number }

/**
 * Where an event stands now: running, upcoming or ended, with its dates when the events calendar has
 * them (`dated`), or `ended` alone when only the id tells it is over (a past month's season).
 */
export type OfferEventStatus =
  | ({ phase: "running" | "upcoming" | "ended"; dated: true } & EventWindow)
  | { phase: "ended"; dated: false }

/** A calendar row, as the `events-calendar` dataset serves it (one row per day it shows on). */
export type OfferCalendarRow = {
  definitionId: string
  startUtc: string
  endUtc: string
  parameters: Record<string, unknown> | null
}

/** What dates an event: the events calendar's windows by definition and featured hero. */
export type OfferEventDates = {
  /** `definitionId` → featured hero → the hero's windows. */
  windows: ReadonlyMap<string, ReadonlyMap<string, readonly EventWindow[]>>
  /** The featured hero of each Hero Release Event, by its event number. */
  hreHeroes: ReadonlyMap<number, string>
}

/** The calendar's events that sell offers: battle passes, Quests and Hero Release Events. */
const DEFINITIONS: Partial<Record<OfferEvent["kind"], string>> = {
  battlePass: "battle-pass",
  quest: "quest",
  hre: "new-character-event",
}

/** The calendar's windows by definition and featured hero, each window once. */
export function offerEventDates(
  rows: readonly OfferCalendarRow[],
  hreHeroes: ReadonlyMap<number, string>
): OfferEventDates {
  const wanted = new Set(Object.values(DEFINITIONS))
  const windows = new Map<string, Map<string, Map<string, EventWindow>>>()
  for (const row of rows) {
    const hero = row.parameters?.featuredCharacterId
    if (!wanted.has(row.definitionId) || typeof hero !== "string") continue
    const byHero =
      windows.get(row.definitionId) ??
      new Map<string, Map<string, EventWindow>>()
    const ofHero = byHero.get(hero) ?? new Map<string, EventWindow>()
    ofHero.set(`${row.startUtc}/${row.endUtc}`, {
      startMs: Date.parse(row.startUtc),
      endMs: Date.parse(row.endUtc),
    })
    byHero.set(hero, ofHero)
    windows.set(row.definitionId, byHero)
  }
  return {
    windows: new Map(
      [...windows].map(([definition, byHero]) => [
        definition,
        new Map(
          [...byHero].map(([hero, ofHero]) => [hero, [...ofHero.values()]])
        ),
      ])
    ),
    hreHeroes,
  }
}

/** The hero whose shards the group's offers pay most often (a pass's or a Quest bundle's hero). */
export function featuredHero(
  group: Pick<OfferEventGroup, "offers">
): string | undefined {
  const counts = new Map<string, number>()
  for (const offer of group.offers) {
    for (const reward of offer.rewards) {
      const unit = /^shards_(.+)$/.exec(reward.type)?.[1]
      if (unit !== undefined) counts.set(unit, (counts.get(unit) ?? 0) + 1)
    }
  }
  return [...counts].toSorted((a, b) => b[1] - a[1])[0]?.[0]
}

/** The window running now, else the next one, else the last one that ended. */
function nearestWindow(
  windows: readonly EventWindow[],
  nowMs: number
): EventWindow | undefined {
  const running = windows.find(
    (window) => window.startMs <= nowMs && nowMs < window.endMs
  )
  if (running) return running
  const upcoming = windows
    .filter((window) => window.startMs > nowMs)
    .toSorted((a, b) => a.startMs - b.startMs)[0]
  return upcoming ?? windows.toSorted((a, b) => b.endMs - a.endMs)[0]
}

const dated = (
  window: EventWindow,
  nowMs: number
): Extract<OfferEventStatus, { dated: true }> => ({
  phase:
    nowMs < window.startMs
      ? "upcoming"
      : nowMs < window.endMs
        ? "running"
        : "ended",
  dated: true,
  ...window,
})

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
]

/**
 * When the event ends for sure, from its id: a month's season with the month, the Advent calendar on
 * Christmas, the Holidays season at the end of the next January.
 */
function endFromId(event: OfferEvent): number | undefined {
  if (event.kind === "advent") return Date.UTC(Number(event.year), 11, 25)
  if (event.kind !== "season") return undefined
  const year = Number(event.edition)
  if (year < 1000) return undefined
  if (event.season === "holidays") return Date.UTC(year + 1, 1, 1)
  const month = MONTHS.indexOf(event.season)
  return month === -1 ? undefined : Date.UTC(year, month + 1, 1)
}

/**
 * Where the group's event stands at `nowMs`: from the events calendar for a battle pass, a Quest or a
 * Hero Release Event (matched by featured hero), else ended once the id's month or calendar is over.
 * Null when nothing tells (offers no event sells, recurring events, an event the calendar lacks).
 */
export function offerEventStatus(
  group: OfferEventGroup,
  dates: OfferEventDates,
  nowMs: number
): OfferEventStatus | null {
  const { event } = group
  if (event === null) return null
  const definition = DEFINITIONS[event.kind]
  if (definition !== undefined) {
    const hero =
      event.kind === "hre"
        ? dates.hreHeroes.get(event.number)
        : featuredHero(group)
    const window = nearestWindow(
      (hero === undefined
        ? undefined
        : dates.windows.get(definition)?.get(hero)) ?? [],
      nowMs
    )
    return window ? dated(window, nowMs) : null
  }
  const endMs = endFromId(event)
  return endMs !== undefined && endMs <= nowMs
    ? { phase: "ended", dated: false }
    : null
}

/** Running first, then upcoming, then undated, then ended. */
export function statusRank(status: OfferEventStatus | null): number {
  if (status === null) return 2
  return { running: 0, upcoming: 1, ended: 3 }[status.phase]
}

/**
 * Each group's status, with the battle passes, Quests and Hero Release Events the calendar no longer
 * lists marked ended: they are numbered in order, so one numbered below an event the calendar dates is
 * over.
 */
export function offerEventStatuses(
  groups: readonly OfferEventGroup[],
  dates: OfferEventDates,
  nowMs: number
): Map<string, OfferEventStatus | null> {
  const statuses = new Map(
    groups.map((group) => [group.key, offerEventStatus(group, dates, nowMs)])
  )
  const earliestDated = new Map<OfferEvent["kind"], number>()
  for (const group of groups) {
    const { event } = group
    if (!isNumbered(event) || statuses.get(group.key)?.dated !== true) continue
    earliestDated.set(
      event.kind,
      Math.min(earliestDated.get(event.kind) ?? event.number, event.number)
    )
  }
  for (const group of groups) {
    const { event } = group
    if (!isNumbered(event) || statuses.get(group.key) !== null) continue
    const earliest = earliestDated.get(event.kind)
    if (earliest !== undefined && event.number < earliest)
      statuses.set(group.key, { phase: "ended", dated: false })
  }
  return statuses
}

/** A battle pass, Quest or Hero Release Event: numbered in the order they run. */
function isNumbered(
  event: OfferEvent | null
): event is Extract<OfferEvent, { kind: "battlePass" | "quest" | "hre" }> {
  return event !== null && DEFINITIONS[event.kind] !== undefined
}
