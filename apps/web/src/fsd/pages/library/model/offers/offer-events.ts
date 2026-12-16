import { firstDifference } from "@/shared/lib"

import type { LibraryOffer } from "./library-offers"

/**
 * The event that sells an offer, read from its id (and the API's event fields), as the game data
 * names no event for most offers: a seasonal event (a month's season, Holidays, Crescendo) with its
 * daily calendar, the advent calendar, the Blackstone Week calendar, a battle pass, a Quest event, a Hero Release Event, a
 * Legendary Event (its pass and its chests), a home screen event (HSE) or a campaign event. `day` is the calendar day the
 * offer is sold on, when it is a calendar offer.
 */
export type OfferEvent =
  | {
      kind: "season"
      /** A month (`june`), `holidays`, or another season's words (`crescendo`, `summer_deal`). */
      season: string
      /** The year (`2026`), or the season's number (`01`). */
      edition: string
      day: number | null
    }
  | { kind: "advent"; year: string; day: number | null }
  /** The Blackstone Week calendar: Blackstone-priced offers, one set per day. */
  | { kind: "blackstoneWeek"; day: number | null }
  | { kind: "battlePass"; number: number }
  | { kind: "quest"; number: number }
  | { kind: "hre"; number: number }
  | { kind: "legendaryEvent"; number: number }
  /** A home screen event, by the id's snake_case name (`squig_smash`, `faction_boost_space_wolves`). */
  | { kind: "hse"; event: string }
  /** A campaign event, by its campaign group id (`eventCampaign3`). */
  | { kind: "campaignEvent"; groupId: string }

/** The kinds of event, in the order the page shows them. */
export const OFFER_EVENT_KINDS = [
  "season",
  "advent",
  "blackstoneWeek",
  "battlePass",
  "hre",
  "quest",
  "legendaryEvent",
  "campaignEvent",
  "hse",
] as const satisfies readonly OfferEvent["kind"][]

const SEASON_ID =
  /^(?:calendar_)?seasonal_event_([a-z]+(?:_[a-z]+)*)_(\d+)(?:_day_(\d+))?(?:_|$)/
const ADVENT_ID = /^calendar_advent_(\d+)(?:_day_(\d+))?(?:_|$)/
const BLACKSTONE_WEEK_ID = /^calendar_blackstone_week(?:_day_(\d+))?(?:_|$)/
/** A seasonal event's progress chests (`se_progress_chest_june_2026_week1_3`) and loyalty currency. */
const SEASON_SHOP_ID =
  /^(?:se_progress_chest|loyalty_currency)_([a-z]+(?:_[a-z]+)*)_(\d+)(?:_week\d+)?(?:_\d+)?$/
const LEGENDARY_EVENT_CHEST_ID = /^leg_event_(\d+)_progress_chest_/
const BATTLE_PASS_ID = /^bp_(\d+)(?:_|$)/
const LEGENDARY_EVENT_PASS_ID = /^legendary_event_pass_(\d+)(?:_|$)/
const HSE_ID =
  /^homescreen_event_(.+?)(?:_week\d+|_tier_[a-z]+|_(?:booster|bundle|playmore)(?:_v\d+)?)(?:_|$)/
const CAMPAIGN_EVENT_ID = /^(?:campaign_)?(eventCampaign\d+)_/

const optionalDay = (text: string | undefined) =>
  text === undefined ? null : Number(text)

/** The event of a shop product: a season's chest or loyalty currency, or a Blackstone Week day. */
function shopProductEvent(core: string): OfferEvent | undefined {
  const season = SEASON_SHOP_ID.exec(core)
  if (season?.[1] !== undefined && season[2] !== undefined)
    return { kind: "season", season: season[1], edition: season[2], day: null }
  const blackstoneWeek = BLACKSTONE_WEEK_ID.exec(core)
  if (blackstoneWeek)
    return { kind: "blackstoneWeek", day: optionalDay(blackstoneWeek[1]) }
  return undefined
}

/** The event that sells the offer (see {@link OfferEvent}), or null when no event does. */
export function offerEvent(
  offer: Pick<LibraryOffer, "id" | "eventKind" | "eventNumber">
): OfferEvent | null {
  const core = offer.id.replace(/^(?:realMoneyProduct|product)_/, "")
  if (offer.eventNumber !== null) {
    if (offer.eventKind === "heroReleaseEvent")
      return { kind: "hre", number: offer.eventNumber }
    if (offer.eventKind === "questEvent")
      return { kind: "quest", number: offer.eventNumber }
    if (offer.eventKind === "battlePass")
      return { kind: "battlePass", number: offer.eventNumber }
  }
  const season = SEASON_ID.exec(core)
  if (season?.[1] !== undefined && season[2] !== undefined) {
    return {
      kind: "season",
      season: season[1],
      edition: season[2],
      day: optionalDay(season[3]),
    }
  }
  const shop = shopProductEvent(core)
  if (shop) return shop
  const advent = ADVENT_ID.exec(core)
  if (advent?.[1] !== undefined)
    return { kind: "advent", year: advent[1], day: optionalDay(advent[2]) }
  const pass = BATTLE_PASS_ID.exec(core)
  if (pass) return { kind: "battlePass", number: Number(pass[1]) }
  const legendary =
    LEGENDARY_EVENT_PASS_ID.exec(core) ?? LEGENDARY_EVENT_CHEST_ID.exec(core)
  if (legendary) return { kind: "legendaryEvent", number: Number(legendary[1]) }
  const hse = HSE_ID.exec(core)
  if (hse?.[1] !== undefined) return { kind: "hse", event: hse[1] }
  const campaign = CAMPAIGN_EVENT_ID.exec(core)
  if (campaign?.[1] !== undefined)
    return { kind: "campaignEvent", groupId: campaign[1] }
  return null
}

/** What groups offers of one event: the event without the offer's day. */
export function offerEventKey(event: OfferEvent): string {
  switch (event.kind) {
    case "season":
      return `season:${event.season}_${event.edition}`
    case "advent":
      return `advent:${event.year}`
    case "blackstoneWeek":
      return "blackstoneWeek"
    case "hse":
      return `hse:${event.event}`
    case "campaignEvent":
      return `campaignEvent:${event.groupId}`
    default:
      return `${event.kind}:${event.number}`
  }
}

/** The calendar day of the offer, when its event sells it on one day of a calendar. */
const eventDay = (event: OfferEvent | null) =>
  event?.kind === "season" ||
  event?.kind === "advent" ||
  event?.kind === "blackstoneWeek"
    ? event.day
    : null

/** The event without the offer's day: what the offers of a group share. */
const withoutDay = (event: OfferEvent | null): OfferEvent | null =>
  event?.kind === "season" ||
  event?.kind === "advent" ||
  event?.kind === "blackstoneWeek"
    ? { ...event, day: null }
    : event

/** One event's offers, or one category of the offers no event sells, for the grouped list. */
export type OfferEventGroup = {
  /** The event's key ({@link offerEventKey}), or `category:<category>` for offers no event sells. */
  key: string
  /** The event, without a day; null for the offers no event sells. */
  event: OfferEvent | null
  /** The category of offers no event sells; null for an event's group. */
  category: string | null
  offers: LibraryOffer[]
  /** The calendar days the offers are sold on (0 when none is a calendar offer). */
  days: number
}

/**
 * The listed offers grouped by event, and the offers no event sells by category after them.
 * `listed` is already filtered and sorted: a group comes in the order of its first offer, so the
 * group with the best offer for the sort leads. A calendar's offers are in day order (offers for the
 * whole event first), the sort's order within a day.
 */
export function groupOffersByEvent(
  listed: readonly LibraryOffer[],
  eventOf: (offer: LibraryOffer) => OfferEvent | null = offerEvent
): OfferEventGroup[] {
  const groups = new Map<string, OfferEventGroup>()
  const rank = new Map(listed.map((offer, index) => [offer.id, index]))
  for (const offer of listed) {
    const event = eventOf(offer)
    const key =
      event === null ? `category:${offer.category}` : offerEventKey(event)
    const group = groups.get(key) ?? {
      key,
      event: withoutDay(event),
      category: event === null ? offer.category : null,
      offers: [],
      days: 0,
    }
    group.offers.push(offer)
    groups.set(key, group)
  }
  const ordered = [...groups.values()].map((group) => {
    const days = group.offers.map((offer) => eventDay(eventOf(offer)) ?? 0)
    const dayOf = new Map(
      group.offers.map((offer, index) => [offer.id, days[index] ?? 0])
    )
    return {
      ...group,
      days: new Set(days.filter((day) => day > 0)).size,
      offers: group.offers.toSorted((a, b) =>
        firstDifference(
          (dayOf.get(a.id) ?? 0) - (dayOf.get(b.id) ?? 0),
          (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0)
        )
      ),
    }
  })
  return [
    ...ordered.filter((group) => group.event !== null),
    ...ordered.filter((group) => group.event === null),
  ]
}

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
 * Newest first, as far as the ids tell: a season by year and month (Holidays after December, a season
 * with no month at the end of its year, one with no year, such as Crescendo, before the dated ones),
 * a numbered event by number, a campaign event by campaign number. Null for groups the ids can't date
 * (home screen events, categories), which go by name.
 */
function eventRecency(event: OfferEvent | null): number | null {
  if (event === null) return null
  switch (event.kind) {
    case "season": {
      const year = Number(event.edition)
      if (year < 1000) return Number.POSITIVE_INFINITY
      const month =
        event.season === "holidays" ? 12 : MONTHS.indexOf(event.season)
      return year * 100 + month
    }
    case "advent":
      return Number(event.year)
    case "blackstoneWeek":
    case "hse":
      return null
    case "campaignEvent":
      return Number(/\d+$/.exec(event.groupId)?.[0] ?? 0)
    default:
      return event.number
  }
}

/** One kind of event's groups (`none`: the offers no event sells, by category). */
export type OfferEventSection = {
  kind: OfferEvent["kind"] | "none"
  groups: OfferEventGroup[]
}

/**
 * The groups by kind of event, in {@link OFFER_EVENT_KINDS} order with the offers no event sells
 * last, each kind's groups by `rankOf` (running, upcoming, then ended), then newest first (see
 * {@link eventRecency}), else by name.
 */
export function offerEventSections(
  groups: readonly OfferEventGroup[],
  nameOf: (group: OfferEventGroup) => string,
  locale: string,
  rankOf: (group: OfferEventGroup) => number = () => 0
): OfferEventSection[] {
  const kinds = [...OFFER_EVENT_KINDS, "none"] as const
  return kinds.flatMap((kind): OfferEventSection[] => {
    const ofKind = groups
      .filter((group) => (group.event?.kind ?? "none") === kind)
      .toSorted((a, b) => {
        const recencyA = eventRecency(a.event)
        const recencyB = eventRecency(b.event)
        return firstDifference(
          rankOf(a) - rankOf(b),
          recencyA === null || recencyB === null ? 0 : recencyB - recencyA,
          nameOf(a).localeCompare(nameOf(b), locale)
        )
      })
    return ofKind.length === 0 ? [] : [{ kind, groups: ofKind }]
  })
}
