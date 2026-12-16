import { useTranslation } from "react-i18next"
import { gemIcon } from "@workspace/game-catalog"

import { useNumberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"
import type { EventRewardFormat } from "@/widgets/event-rewards"

import { isFreeOffer } from "../../model/offers/library-offers"
import type { LibraryOffer } from "../../model/offers/library-offers"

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
  offer: Pick<LibraryOffer, "priceUsdCents" | "cost">
  format: EventRewardFormat
  withBs?: boolean
}) {
  const { t } = useTranslation("library")
  const usd = useNumberFormat({ style: "currency", currency: "USD" })
  const whole = useNumberFormat({ maximumFractionDigits: 0 })
  if (offer.priceUsdCents > 0)
    return <>{usd.format(offer.priceUsdCents / 100)}</>
  const cost = offer.cost
  if (cost == null || isFreeOffer(offer)) return <>{t("offers.row.free")}</>
  const display = format.reward(cost.type)
  const amount = format.number(cost.amount)
  return (
    <span className="inline-flex flex-col items-end">
      <span
        className="inline-flex items-center gap-1"
        data-testid="library-offer-cost"
      >
        {display.iconUrl === undefined ? (
          `${amount} ${display.label}`
        ) : (
          <>
            <EntityIcon alt={display.label} size="icon" src={display.iconUrl} />
            {amount}
          </>
        )}
      </span>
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
