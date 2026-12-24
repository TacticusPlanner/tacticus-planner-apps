import { useTranslation } from "react-i18next"

import { useNumberFormat } from "@/shared/lib"

import { isFreeOffer } from "../../model/offers/library-offers"
import type { OfferPrice } from "../../model/offers/library-offers"
import type { DealValue } from "../../model/offers/offer-deals"
import type { OfferRewardFormat } from "../../model/offers/use-library-offers"

/** An offer's price in words, for a sentence or an option: "$4.99", "500 Blackstone", "Free". */
export function useOfferPriceText(
  format: OfferRewardFormat
): (offer: OfferPrice) => string {
  const { t } = useTranslation("library")
  const usd = useNumberFormat({ style: "currency", currency: "USD" })
  return (offer) => {
    if (offer.priceUsdCents > 0) return usd.format(offer.priceUsdCents / 100)
    if (offer.cost == null || isFreeOffer(offer)) return t("offers.row.free")
    const { type, amount } = offer.cost
    return `${format.number(amount)} ${format.reward(type, amount).label}`
  }
}

/**
 * How many times its price an offer is worth: one figure, or the worst to the best of a deal's
 * sizes; "at least" when some of its rewards have no price. "Not valued" with nothing to go by, and
 * nothing at all for a free offer or an event's chest.
 */
export function useOfferMultipleText(): (value: DealValue) => string | null {
  const { t } = useTranslation("library")
  const ratio = useNumberFormat({
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  return (value) => {
    if (value.state === "free" || value.state === "eventChest") return null
    if (value.state === "unvalued") return t("offers.row.notValued")
    const [from, to] = [ratio.format(value.worst), ratio.format(value.best)]
    if (value.atLeast) return t("offers.row.atLeast", { multiple: from })
    return from === to
      ? t("offers.row.multiple", { multiple: to })
      : t("offers.row.multipleRange", { from, to })
  }
}
