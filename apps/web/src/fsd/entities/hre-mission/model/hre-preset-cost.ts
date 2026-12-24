import type { OfferStorageModel } from "@workspace/game-catalog"

import { HRE_EVENT_WEEKS } from "./hre-reward-tables"

type HreOffer = Pick<
  OfferStorageModel,
  "id" | "eventKind" | "eventNumber" | "eventWeek" | "priceUsdCents"
>

/** What the paid presets cost in US cents at the event's own prices; null when an offer is missing.
 *  Heavy leaves out the Premium Battle Pass, which another shop sells at two prices. */
type HrePresetCosts = { light: number | null; heavy: number | null }

/** The prices of the event's paid offers of one kind in one week, dearest last. */
function pricesOf(
  offers: readonly HreOffer[],
  kind: "hreEventWeeklyPass" | "hreEcBonus" | "hreBundle",
  week: number
): number[] {
  return offers
    .filter(
      (offer) => offer.eventWeek === week && offer.id.includes(`_${kind}_`)
    )
    .map((offer) => offer.priceUsdCents)
    .toSorted((a, b) => a - b)
}

/**
 * What Light (the week 1 pass and Bonus Delivery) and Heavy (every week's pass, Bonus Delivery and
 * largest currency bundle) cost for the event `eventNumber`, from its own offers.
 */
export function hrePresetCosts(
  offers: readonly HreOffer[],
  eventNumber: number | null
): HrePresetCosts {
  if (eventNumber === null) return { light: null, heavy: null }
  const own = offers.filter(
    (offer) =>
      offer.eventKind === "heroReleaseEvent" &&
      offer.eventNumber === eventNumber
  )
  const passAndDelivery = (week: number) => {
    const pass = pricesOf(own, "hreEventWeeklyPass", week).at(-1)
    const delivery = pricesOf(own, "hreEcBonus", week).at(-1)
    return pass === undefined || delivery === undefined ? null : pass + delivery
  }
  let heavy: number | null = 0
  for (let week = 1; week <= HRE_EVENT_WEEKS; week += 1) {
    const base = passAndDelivery(week)
    const bundle = pricesOf(own, "hreBundle", week).at(-1)
    heavy =
      heavy === null || base === null || bundle === undefined
        ? null
        : heavy + base + bundle
  }
  return { light: passAndDelivery(1), heavy }
}
