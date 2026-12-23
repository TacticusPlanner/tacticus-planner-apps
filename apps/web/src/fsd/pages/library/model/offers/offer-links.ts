import type { OfferEvent } from "./offer-events"

/** The planner's page for each kind of event it plans, named as the navigation names it. */
const EVENT_PAGES = {
  quest: { path: "/dailies/quest", labelKey: "dailies:tabs.quest" },
  hre: { path: "/dailies/hre", labelKey: "dailies:tabs.hre" },
  hse: { path: "/dailies/hse", labelKey: "dailies:tabs.hse" },
  season: { path: "/plan/survival", labelKey: "common:goals.tabs.survival" },
  campaignEvent: {
    path: "/plan/campaign-events",
    labelKey: "common:goals.tabs.campaignEvents",
  },
} as const

type PlannedKind = keyof typeof EVENT_PAGES

const isPlanned = (kind: OfferEvent["kind"]): kind is PlannedKind =>
  kind in EVENT_PAGES

export type OfferEventPage = {
  path: string
  labelKey:
    | (typeof EVENT_PAGES)[PlannedKind]["labelKey"]
    | "library:offers.events.kinds.legendaryEvent"
}

/**
 * The planner's page for an offer's event, or undefined when it has none this player can open: all
 * but Legendary Events need an account.
 */
export function offerEventPage(
  event: OfferEvent,
  hero: string | undefined,
  signedIn: boolean
): OfferEventPage | undefined {
  if (event.kind === "legendaryEvent")
    return {
      path:
        hero === undefined ? "/legendary-events" : `/legendary-events/${hero}`,
      labelKey: "library:offers.events.kinds.legendaryEvent",
    }
  return signedIn && isPlanned(event.kind) ? EVENT_PAGES[event.kind] : undefined
}
