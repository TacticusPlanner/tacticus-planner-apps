import { useTranslation } from "react-i18next"
import { gemIcon } from "@workspace/game-catalog"

import { useNumberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

import { isFreeOffer } from "../../model/offers/library-offers"
import type { OfferPrice as OfferPriced } from "../../model/offers/library-offers"
import type { OfferDeal } from "../../model/offers/offer-deals"
import type { OfferRewardFormat } from "../../model/offers/use-library-offers"
import { useOfferPriceText } from "./use-offer-texts"

/**
 * What an offer costs: its dollar price, "Free", or a shop product's currency icon and amount. A
 * currency other than Blackstone also shows what that amount is worth in Blackstone, when it has a
 * price (`withBs`).
 */
export function OfferPrice({
  offer,
  format,
  withBs = false,
}: {
  offer: OfferPriced
  format: OfferRewardFormat
  withBs?: boolean
}) {
  const { t } = useTranslation("library")
  const whole = useNumberFormat({ maximumFractionDigits: 0 })
  const priceText = useOfferPriceText(format)
  const cost = offer.cost
  if (offer.priceUsdCents > 0 || cost == null || isFreeOffer(offer))
    return <>{priceText(offer)}</>
  return (
    <span className="inline-flex flex-col items-end">
      <CostAmount format={format} offer={offer} />
      {withBs && cost.type !== "gems" && cost.bs !== null && cost.bs > 0 ? (
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          {t("offers.row.costBs")}
          <EntityIcon alt="" size="icon-sm" src={gemIcon()} />
          {whole.format(cost.bs)}
        </span>
      ) : null}
    </span>
  )
}

/** A deal's price, from its cheapest size to its dearest. */
export function DealPrice({
  deal,
  format,
}: {
  deal: OfferDeal
  format: OfferRewardFormat
}) {
  const priceText = useOfferPriceText(format)
  const dearest = deal.sizes.at(-1) ?? deal.offer
  if (priceText(dearest) === priceText(deal.offer))
    return <OfferPrice format={format} offer={deal.offer} />
  return (
    <span className="inline-flex items-center gap-1">
      <OfferPrice format={format} offer={deal.offer} />–
      <OfferPrice format={format} offer={dearest} />
    </span>
  )
}

/** A shop product's currency icon and amount; the currency's name where it has no icon. */
export function CostAmount({
  offer,
  format,
}: {
  offer: OfferPriced
  format: OfferRewardFormat
}) {
  if (offer.cost == null) return null
  const { type, amount } = offer.cost
  const { iconUrl, label } = format.reward(type, amount)
  return (
    <span
      className="inline-flex items-center gap-1"
      data-testid="library-offer-cost"
    >
      {iconUrl === undefined ? (
        `${format.number(amount)} ${label}`
      ) : (
        <>
          <EntityIcon alt={label} size="icon" src={iconUrl} />
          {format.number(amount)}
        </>
      )}
    </span>
  )
}

/** The icon of the currency an event's chests cost, before an amount of it. */
export function ChestCurrency({
  offer,
  format,
}: {
  offer: OfferPriced
  format: OfferRewardFormat
}) {
  if (offer.cost == null) return null
  const { iconUrl, label } = format.reward(offer.cost.type, 2)
  return iconUrl === undefined ? (
    label
  ) : (
    <EntityIcon alt={label} size="icon" src={iconUrl} />
  )
}
