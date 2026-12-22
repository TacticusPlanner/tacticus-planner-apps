import type { OfferEvent } from "./offer-events"

/** The planner's page for each kind of event it plans; all but Legendary Events need an account. */
const EVENT_PAGES: Partial<Record<OfferEvent["kind"], string>> = {
  quest: "/dailies/quest",
  hre: "/dailies/hre",
  hse: "/dailies/hse",
  season: "/plan/survival",
  campaignEvent: "/plan/campaign-events",
}

/** The planner's page for an offer's event, or undefined when it has none this player can open. */
export function offerEventPage(
  event: OfferEvent,
  hero: string | undefined,
  signedIn: boolean
): string | undefined {
  if (event.kind === "legendaryEvent")
    return hero === undefined
      ? "/legendary-events"
      : `/legendary-events/${hero}`
  return signedIn ? EVENT_PAGES[event.kind] : undefined
}
