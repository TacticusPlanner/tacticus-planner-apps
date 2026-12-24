import type { LibraryOffer } from "./library-offers"
import { seasonMonth } from "./offer-events"
import type { OfferEvent } from "./offer-events"
import { hseOccurrences } from "./offer-hse"

const DAY_MS = 86_400_000

/** When an event runs (Unix ms, end exclusive). */
export type EventWindow = { startMs: number; endMs: number }

/**
 * Where an event stands now: running, upcoming or ended, with its dates when something dates it
 * (`dated`), or `ended` alone when only the id tells it is over (a past month's season).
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

/** A seasonal event's shop, as the `event-shops` dataset serves it: no start until it is announced. */
export type OfferEventShop = {
  eventKey: string
  startUtc: string | null
  dayCount: number
}

/** What dates an event. */
export type OfferEventDates = {
  /** The windows of each event, by {@link windowKeys}. */
  windows: ReadonlyMap<string, readonly EventWindow[]>
  /** The featured hero of each Hero Release Event, by its event number. */
  hreHeroes: ReadonlyMap<number, string>
}

/** What the group of an event's offers is dated by. */
export type DatedGroup = {
  key: string
  event: OfferEvent | null
  offers: readonly LibraryOffer[]
}

/** The calendar's events named by their featured hero, each run of them numbered in order. */
const HERO_EVENTS: Partial<Record<OfferEvent["kind"], string>> = {
  battlePass: "battle-pass",
  quest: "quest",
  hre: "new-character-event",
  legendaryEvent: "legendary-event",
}

/** Survival seasons whose id is not their offers' season: the game draws Crescendo B as `crescendo_01`. */
const SURVIVAL_SEASONS: Readonly<Record<string, string>> = {
  "crescendo-b": "crescendo_01",
}

const text = (value: unknown) => (typeof value === "string" ? value : undefined)

const hseKey = (occurrence: {
  definitionId: string
  variant?: string
  factionId?: string
}) =>
  [
    occurrence.definitionId,
    occurrence.variant ?? "",
    occurrence.factionId ?? "",
  ].join("/")

/** What a calendar row dates, or undefined when no offers go with it. */
function rowKey(row: OfferCalendarRow): string | undefined {
  const { definitionId, parameters } = row
  if (definitionId.startsWith("hse-"))
    return hseKey({
      definitionId,
      variant: text(parameters?.hseVariant),
      factionId: text(parameters?.targetFactionId),
    })
  if (definitionId === "survival") {
    const id = text(parameters?.survivalEventId)
    return id === undefined
      ? undefined
      : `season/${SURVIVAL_SEASONS[id] ?? id.replaceAll("-", "_")}`
  }
  if (definitionId === "campaign-event") return definitionId
  const hero = text(parameters?.featuredCharacterId)
  return hero !== undefined && Object.values(HERO_EVENTS).includes(definitionId)
    ? `${definitionId}/${hero}`
    : undefined
}

/** `Holidays2026` → the season key of its offers (`holidays_2026`). */
function shopSeason(eventKey: string): string | undefined {
  const parts = /^([a-z]+)(\d+)$/i.exec(eventKey)
  return parts?.[1] === undefined
    ? undefined
    : `${parts[1].toLowerCase()}_${parts[2]}`
}

/**
 * Every event's windows, each once: seasonal events from their event shop, or the Survival run that
 * goes with a season without one; the rest from the events calendar. The calendar does not say which
 * campaign event a window is for, so `activeCampaign` (the player's synced one) names the running one.
 */
export function offerEventDates({
  rows,
  shops = [],
  hreHeroes,
  activeCampaign = null,
  nowMs,
}: {
  rows: readonly OfferCalendarRow[]
  shops?: readonly OfferEventShop[]
  hreHeroes: ReadonlyMap<number, string>
  activeCampaign?: string | null
  nowMs: number
}): OfferEventDates {
  const found = new Map<string, Map<string, EventWindow>>()
  const add = (key: string, window: EventWindow) => {
    const windows = found.get(key) ?? new Map<string, EventWindow>()
    windows.set(`${window.startMs}/${window.endMs}`, window)
    found.set(key, windows)
  }
  for (const shop of shops) {
    const season = shopSeason(shop.eventKey)
    if (season === undefined || shop.startUtc === null) continue
    const startMs = Date.parse(shop.startUtc)
    add(`season/${season}`, {
      startMs,
      endMs: startMs + shop.dayCount * DAY_MS,
    })
  }
  const shopKeys = new Set(found.keys())
  for (const row of rows) {
    const key = rowKey(row)
    if (key === undefined || shopKeys.has(key)) continue
    const window = {
      startMs: Date.parse(row.startUtc),
      endMs: Date.parse(row.endUtc),
    }
    if (key !== "campaign-event") add(key, window)
    else if (
      activeCampaign !== null &&
      window.startMs <= nowMs &&
      nowMs < window.endMs
    )
      add(`${key}/${activeCampaign}`, window)
  }
  return {
    windows: new Map(
      [...found].map(([key, windows]) => [key, [...windows.values()]])
    ),
    hreHeroes,
  }
}

/**
 * The hero an event is about: the one whose shards its offers pay most often (a pass's or a Quest
 * bundle's hero), or whose mythic shards when none pay regular ones (a Legendary Event's pass).
 */
export function featuredHero(
  offers: readonly Pick<LibraryOffer, "rewards">[]
): string | undefined {
  const counts = { shards: new Map(), mythicShards: new Map() } as Record<
    "shards" | "mythicShards",
    Map<string, number>
  >
  for (const offer of offers) {
    for (const reward of offer.rewards) {
      const [, kind, unit] =
        /^(shards|mythicShards)_(.+)$/.exec(reward.type) ?? []
      if (unit === undefined) continue
      const count = counts[kind === "shards" ? "shards" : "mythicShards"]
      count.set(unit, (count.get(unit) ?? 0) + 1)
    }
  }
  const most = (count: Map<string, number>) =>
    [...count].toSorted((a, b) => b[1] - a[1])[0]?.[0]
  return most(counts.shards) ?? most(counts.mythicShards)
}

/** What the event's windows are listed under. */
function windowKeys(
  event: OfferEvent,
  offers: DatedGroup["offers"],
  dates: OfferEventDates
): string[] {
  if (event.kind === "season")
    return [`season/${event.season}_${event.edition}`]
  if (event.kind === "hse") return hseOccurrences(event.event).map(hseKey)
  if (event.kind === "campaignEvent") return [`campaign-event/${event.groupId}`]
  const definition = HERO_EVENTS[event.kind]
  if (definition === undefined) return []
  const hero =
    event.kind === "hre"
      ? dates.hreHeroes.get(event.number)
      : featuredHero(offers)
  return hero === undefined ? [] : [`${definition}/${hero}`]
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

/**
 * When a season nothing dates is over for sure, from its id: a month's season with the month, the
 * Holidays season at the end of the next January.
 */
function endFromId(event: OfferEvent): number | undefined {
  if (event.kind !== "season") return undefined
  const year = Number(event.edition)
  if (year < 1000) return undefined
  if (event.season === "holidays") return Date.UTC(year + 1, 1, 1)
  const month = seasonMonth(event.season)
  return month === undefined ? undefined : Date.UTC(year, month, 1)
}

/** The Advent calendar opens one door a day, December 1 to 24. */
const adventWindow = (year: string): EventWindow => ({
  startMs: Date.UTC(Number(year), 11, 1),
  endMs: Date.UTC(Number(year), 11, 25),
})

/**
 * Where the group's event stands at `nowMs`, or null when nothing tells (offers no event sells, an
 * event nobody has dated yet).
 */
export function offerEventStatus(
  { event, offers }: DatedGroup,
  dates: OfferEventDates,
  nowMs: number
): OfferEventStatus | null {
  if (event === null) return null
  if (event.kind === "advent") return dated(adventWindow(event.year), nowMs)
  const window = nearestWindow(
    windowKeys(event, offers, dates).flatMap(
      (key) => dates.windows.get(key) ?? []
    ),
    nowMs
  )
  if (window) return dated(window, nowMs)
  const endMs = endFromId(event)
  return endMs !== undefined && endMs <= nowMs
    ? { phase: "ended", dated: false }
    : null
}

/**
 * Each group's status, with the battle passes, Quests, Hero Release Events and Legendary Events the
 * calendar no longer lists marked ended: they are numbered in order, so one numbered below an event
 * the calendar dates is over.
 */
export function offerEventStatuses(
  groups: readonly DatedGroup[],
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

/** An event numbered in the order it runs. */
function isNumbered(
  event: OfferEvent | null
): event is Extract<OfferEvent, { number: number }> {
  return event !== null && HERO_EVENTS[event.kind] !== undefined
}

/** The day of a dated event at `nowMs` (its first is 1), and how many it has. */
export function eventDayOf(
  window: EventWindow,
  nowMs: number
): { day: number; total: number } {
  return {
    day: Math.floor((nowMs - window.startMs) / DAY_MS) + 1,
    total: Math.round((window.endMs - window.startMs) / DAY_MS),
  }
}
