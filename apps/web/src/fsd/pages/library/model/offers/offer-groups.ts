import { firstDifference } from "@/shared/lib"

import type { LibraryOfferSort } from "./library-offers"
import { eventChestStep, isFreeOffer } from "./library-offers"
import { bestMultiple, compareKeys, dealSortKey } from "./offer-deals"
import type { ForYouValues, OfferDeal } from "./offer-deals"
import { eventDayOf, offerEventStatuses } from "./offer-event-dates"
import type { OfferEventDates, OfferEventStatus } from "./offer-event-dates"
import {
  eventDay,
  eventRecency,
  offerEvent,
  offerEventKey,
  withoutDay,
} from "./offer-events"
import type { OfferEvent } from "./offer-events"

/** One event's deals, the chain of chests its currency buys, or one category of the deals no event sells. */
export type OfferGroup = {
  /**
   * The event's key ({@link offerEventKey}), with `:chests` for its chests, or `category:<category>`
   * for deals no event sells.
   */
  key: string
  /** Whether these are the event's chests, in the order they open. */
  chests: boolean
  /** The event, without a day; null for the deals no event sells. */
  event: OfferEvent | null
  /** The category of deals no event sells; null for an event's group. */
  category: string | null
  deals: OfferDeal[]
  status: OfferEventStatus | null
  /** The calendar day the event is on and how many it has, while it sells offers day by day. */
  today: { day: number; total: number } | null
}

/** The calendar day a deal is sold on; null for a deal of the whole event. */
const dealDay = (deal: OfferDeal) => eventDay(offerEvent(deal.offer))

type GroupedDeals = Pick<OfferGroup, "key" | "event" | "category" | "deals">

/** The deals by the event that sells them, or by category when none does, in the deals' order. */
function dealsByEvent(deals: readonly OfferDeal[]): GroupedDeals[] {
  const groups = new Map<string, GroupedDeals>()
  for (const deal of deals) {
    const event = offerEvent(deal.offer)
    const { category } = deal.offer
    const key = event === null ? `category:${category}` : offerEventKey(event)
    const group = groups.get(key)
    if (group) group.deals.push(deal)
    else
      groups.set(key, {
        key,
        event: withoutDay(event),
        category: event === null ? category : null,
        deals: [deal],
      })
  }
  return [...groups.values()]
}

/** Where each event stands, by its group's key; null for one with no date. */
export type OfferStatuses = ReadonlyMap<string, OfferEventStatus | null>

/**
 * Where each event stands at `nowMs`. Read from every deal, never from what a search or filter left:
 * an event is dated by the hero its offers pay most, and an old one is over because a later one of
 * its kind is dated.
 */
export const offerStatuses = (
  allDeals: readonly OfferDeal[],
  dates: OfferEventDates,
  nowMs: number
): OfferStatuses =>
  offerEventStatuses(
    dealsByEvent(allDeals).map(({ key, event, deals }) => ({
      key,
      event,
      offers: deals.flatMap((deal) => deal.sizes),
    })),
    dates,
    nowMs
  )

/** The key of the group of an event's chests, from its event's. */
const chestsKey = (eventKey: string) => `${eventKey}:chests`

const isChest = (deal: OfferDeal) => eventChestStep(deal.offer) !== null

/** Chests in the order they open: by week, then by number. */
const byChestOrder = (a: OfferDeal, b: OfferDeal) => {
  const [stepA, stepB] = [eventChestStep(a.offer), eventChestStep(b.offer)]
  return firstDifference(
    (stepA?.week ?? 0) - (stepB?.week ?? 0),
    (stepA?.number ?? 0) - (stepB?.number ?? 0)
  )
}

const chestCost = (deal: OfferDeal) => deal.offer.cost?.amount ?? 0

/** What the chests cost in their event's currency. */
export type ChestTotals = {
  /** Each chest with the ones before it in its week, by deal id. */
  upTo: ReadonlyMap<string, number>
  /** Each event's whole chain, by the key of its chests' group. */
  chains: ReadonlyMap<string, { chests: number; total: number }>
}

/** Read from every deal: a search or filter that hides a chest does not make the next one cheaper. */
export function chestTotals(allDeals: readonly OfferDeal[]): ChestTotals {
  const upTo = new Map<string, number>()
  const chains = new Map<string, { chests: number; total: number }>()
  for (const { key, deals } of dealsByEvent(allDeals)) {
    const chests = deals.filter(isChest).toSorted(byChestOrder)
    const byWeek = new Map<number, number>()
    for (const deal of chests) {
      const week = eventChestStep(deal.offer)?.week ?? 1
      const total = (byWeek.get(week) ?? 0) + chestCost(deal)
      byWeek.set(week, total)
      upTo.set(deal.id, total)
    }
    chains.set(chestsKey(key), {
      chests: chests.length,
      total: chests.reduce((sum, deal) => sum + chestCost(deal), 0),
    })
  }
  return { upTo, chains }
}

/** What a group's whole chain costs; null while a filter hides some of it, or with no costs. */
export function chainTotal(
  { key, deals }: Pick<OfferGroup, "key" | "deals">,
  { chains }: ChestTotals
): number | null {
  const chain = chains.get(key)
  return chain !== undefined && chain.total > 0 && chain.chests === deals.length
    ? chain.total
    : null
}

/**
 * The listed deals grouped by event, and the deals no event sells by category, each with where its
 * event stands ({@link offerStatuses}). An event's chests are a group of their own, in the order they
 * open. `listed` is already sorted: a calendar's deals go in day order (deals for the whole event
 * first), the sort's order within a day.
 */
export const groupOfferDeals = (
  listed: readonly OfferDeal[],
  statuses: OfferStatuses,
  nowMs: number
): OfferGroup[] =>
  dealsByEvent(listed).flatMap((group) => {
    const status = statuses.get(group.key) ?? null
    const chests = group.deals.filter(isChest)
    const offers = group.deals.filter((deal) => !isChest(deal))
    const daily = offers.some((deal) => dealDay(deal) !== null)
    const groups: OfferGroup[] = [
      {
        ...group,
        chests: false,
        // Sorting keeps the sort's order within a day.
        deals: offers.toSorted((a, b) => (dealDay(a) ?? 0) - (dealDay(b) ?? 0)),
        status,
        today:
          daily && status?.phase === "running"
            ? eventDayOf(status, nowMs)
            : null,
      },
      {
        ...group,
        key: chestsKey(group.key),
        chests: true,
        deals: chests.toSorted(byChestOrder),
        status,
        today: null,
      },
    ]
    return groups.filter(({ deals }) => deals.length > 0)
  })

/** How many events (or categories) the groups are for: an event's offers and its chests are one. */
export const eventCount = (groups: readonly OfferGroup[]): number =>
  new Set(groups.map(({ key, chests }) => (chests ? key : chestsKey(key)))).size

/** The page's sections, in order: what can be bought now first, what is over last. */
const OFFER_SECTIONS = ["now", "upcoming", "always", "undated", "past"] as const
export type OfferSectionKind = (typeof OFFER_SECTIONS)[number]

export type OfferSection = { kind: OfferSectionKind; groups: OfferGroup[] }

function sectionOf({ event, status }: OfferGroup): OfferSectionKind {
  if (event === null) return "always"
  if (status === null) return "undated"
  return ({ running: "now", upcoming: "upcoming", ended: "past" } as const)[
    status.phase
  ]
}

/**
 * The groups in {@link OFFER_SECTIONS}, empty sections left out. What is on now goes by its best offer
 * for the sort (one bought with money or Blackstone for value for money), what is coming up by its
 * start, what is over by its end (then by what the ids tell), the rest by newest, then by name. An
 * event's chests come right after its offers.
 */
export function offerSections(
  groups: readonly OfferGroup[],
  {
    nameOf,
    locale,
    sort,
    forYou,
  }: {
    nameOf: (group: OfferGroup) => string
    locale: string
    sort: LibraryOfferSort
    forYou?: ForYouValues
  }
): OfferSection[] {
  const best = (group: OfferGroup): number | null =>
    sort === "multiple"
      ? bestMultiple(group.deals, forYou)
      : Math.max(
          ...group.deals.map((deal) => dealSortKey(deal, sort, forYou) ?? 0)
        )
  const byName = (a: OfferGroup, b: OfferGroup) =>
    nameOf(a).localeCompare(nameOf(b), locale)
  const byRecency = (a: OfferGroup, b: OfferGroup) => {
    const [recencyA, recencyB] = [eventRecency(a.event), eventRecency(b.event)]
    // Equal ones too: two events with no year are both infinitely recent, and their difference is NaN.
    return a.event?.kind !== b.event?.kind ||
      recencyA === null ||
      recencyB === null ||
      recencyA === recencyB
      ? 0
      : recencyB - recencyA
  }
  const windowOf = (group: OfferGroup) =>
    group.status?.dated ? group.status : undefined
  const compare: Record<
    OfferSectionKind,
    (a: OfferGroup, b: OfferGroup) => number
  > = {
    now: (a, b) => firstDifference(compareKeys(best(a), best(b)), byName(a, b)),
    upcoming: (a, b) =>
      firstDifference(
        (windowOf(a)?.startMs ?? 0) - (windowOf(b)?.startMs ?? 0),
        byName(a, b)
      ),
    always: byName,
    undated: (a, b) => firstDifference(byRecency(a, b), byName(a, b)),
    past: (a, b) =>
      firstDifference(
        (windowOf(b)?.endMs ?? 0) - (windowOf(a)?.endMs ?? 0),
        byRecency(a, b),
        byName(a, b)
      ),
  }
  return OFFER_SECTIONS.flatMap((kind) => {
    const ofKind = groups.filter((group) => sectionOf(group) === kind)
    const chests = new Map(
      ofKind.filter((group) => group.chests).map((group) => [group.key, group])
    )
    const offers = ofKind.filter((group) => !group.chests)
    const withOffers = new Set(offers.map((group) => chestsKey(group.key)))
    // Chests of an event with no other offer listed take the event's place themselves.
    const alone = [...chests.values()].filter(({ key }) => !withOffers.has(key))
    return ofKind.length === 0
      ? []
      : [
          {
            kind,
            groups: [...offers, ...alone]
              .toSorted(compare[kind])
              .flatMap((group) => [
                group,
                ...[chests.get(chestsKey(group.key))].filter(
                  (own) => own !== undefined
                ),
              ]),
          },
        ]
  })
}

/**
 * The free offers of today's calendar doors: what a player can collect now. Only a calendar dates its
 * free offers to a day, so a pass's free track is not one of them.
 */
export const freeToday = (groups: readonly OfferGroup[]): OfferDeal[] =>
  groups.flatMap((group) =>
    group.today === null
      ? []
      : group.deals.filter(
          (deal) =>
            dealDay(deal) === group.today?.day && isFreeOffer(deal.offer)
        )
  )

/**
 * A running calendar's deals for today and the whole event, and those of its other days; no other
 * days when the group has none for today (a search for another day's offer).
 */
export function splitToday(group: OfferGroup): {
  shown: OfferDeal[]
  otherDays: OfferDeal[]
} {
  const { deals, today } = group
  if (today === null) return { shown: deals, otherDays: [] }
  const isToday = (deal: OfferDeal) => {
    const day = dealDay(deal)
    return day === null || day === today.day
  }
  const shown = deals.filter(isToday)
  return shown.length === 0
    ? { shown: deals, otherDays: [] }
    : { shown, otherDays: deals.filter((deal) => !isToday(deal)) }
}
