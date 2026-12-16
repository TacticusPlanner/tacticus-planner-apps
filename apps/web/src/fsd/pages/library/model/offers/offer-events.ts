import { firstDifference } from "@/shared/lib"

import type { LibraryOffer } from "./library-offers"

/**
 * The event that sells an offer, read from its id (and the API's event fields), as the game data
 * names no event for most offers: a seasonal event (a month's season, Holidays, Crescendo) with its
 * daily calendar, the advent calendar, a battle pass, a Quest event, a Hero Release Event, a
 * Legendary Event pass, a home screen event (HSE) or a campaign event. `day` is the calendar day the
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
  | { kind: "battlePass"; number: number }
  | { kind: "quest"; number: number }
  | { kind: "hre"; number: number }
  | { kind: "legendaryEvent"; number: number }
  /** A home screen event, by the id's snake_case name (`squig_smash`, `faction_boost_space_wolves`). */
  | { kind: "hse"; event: string }
  /** A campaign event, by its campaign group id (`eventCampaign3`). */
  | { kind: "campaignEvent"; groupId: string }

const SEASON_ID =
  /^(?:calendar_)?seasonal_event_([a-z]+(?:_[a-z]+)*)_(\d+)(?:_day_(\d+))?(?:_|$)/
const ADVENT_ID = /^calendar_advent_(\d+)(?:_day_(\d+))?(?:_|$)/
const BATTLE_PASS_ID = /^bp_(\d+)(?:_|$)/
const LEGENDARY_EVENT_PASS_ID = /^legendary_event_pass_(\d+)(?:_|$)/
const HSE_ID =
  /^homescreen_event_(.+?)(?:_week\d+|_tier_[a-z]+|_(?:booster|bundle|playmore)(?:_v\d+)?)(?:_|$)/
const CAMPAIGN_EVENT_ID = /^(?:campaign_)?(eventCampaign\d+)_/

const optionalDay = (text: string | undefined) =>
  text === undefined ? null : Number(text)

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
  const advent = ADVENT_ID.exec(core)
  if (advent?.[1] !== undefined)
    return { kind: "advent", year: advent[1], day: optionalDay(advent[2]) }
  const pass = BATTLE_PASS_ID.exec(core)
  if (pass) return { kind: "battlePass", number: Number(pass[1]) }
  const legendary = LEGENDARY_EVENT_PASS_ID.exec(core)
  if (legendary) return { kind: "legendaryEvent", number: Number(legendary[1]) }
  const hse = HSE_ID.exec(core)
  if (hse?.[1] !== undefined) return { kind: "hse", event: hse[1] }
  const campaign = CAMPAIGN_EVENT_ID.exec(core)
  if (campaign?.[1] !== undefined)
    return { kind: "campaignEvent", groupId: campaign[1] }
  return null
}

/** What groups offers of one event: the event without the offer's day. */
export function offerEventKey(event: OfferEvent | null): string {
  if (event === null) return ""
  switch (event.kind) {
    case "season":
      return `season:${event.season}_${event.edition}`
    case "advent":
      return `advent:${event.year}`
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
  event?.kind === "season" || event?.kind === "advent" ? event.day : null

/** The event without the offer's day: what the offers of a group share. */
const withoutDay = (event: OfferEvent | null): OfferEvent | null =>
  event?.kind === "season" || event?.kind === "advent"
    ? { ...event, day: null }
    : event

/** One event's offers, for the grouped list. */
export type OfferEventGroup = {
  /** The event's key ({@link offerEventKey}); "" for the offers no event sells. */
  key: string
  /** The event, without a day; null for the offers no event sells. */
  event: OfferEvent | null
  offers: LibraryOffer[]
  /** The calendar days the offers are sold on (0 when none is a calendar offer). */
  days: number
}

/**
 * The listed offers grouped by event. `listed` is already filtered and sorted: a group comes in the
 * order of its first offer, so the group with the best offer for the sort leads, and the offers no
 * event sells come last. A calendar's offers are in day order (offers for the whole event first),
 * the sort's order within a day.
 */
export function groupOffersByEvent(
  listed: readonly LibraryOffer[],
  eventOf: (offer: LibraryOffer) => OfferEvent | null = offerEvent
): OfferEventGroup[] {
  const groups = new Map<string, OfferEventGroup>()
  const rank = new Map(listed.map((offer, index) => [offer.id, index]))
  for (const offer of listed) {
    const event = eventOf(offer)
    const key = offerEventKey(event)
    const group = groups.get(key) ?? {
      key,
      event: withoutDay(event),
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
    ...ordered.filter((group) => group.key !== ""),
    ...ordered.filter((group) => group.key === ""),
  ]
}
