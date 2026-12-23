import { useTranslation } from "react-i18next"

import { EntityIcon } from "@/shared/ui"

import type { DealReward } from "../../model/offers/offer-deals"
import type { OfferRewardFormat } from "../../model/offers/use-library-offers"

/**
 * A reward's icon and amount, its name in the icon's alt text; a reward with no icon shows its name,
 * and the unlock of a hero the player has says "Owned".
 */
export function RewardAmount({
  reward,
  format,
  owned = false,
}: {
  reward: DealReward
  format: OfferRewardFormat
  owned?: boolean
}) {
  const { t } = useTranslation("library")
  const { iconUrl, label } = format.reward(reward.type, reward.max)
  const amount = format.amount(reward)
  return (
    <span className="flex items-center gap-1 text-xs">
      {iconUrl === undefined ? (
        <span>
          {amount === null ? null : (
            <span className="tabular-nums">{amount} </span>
          )}
          {label}
        </span>
      ) : (
        <>
          <EntityIcon alt={label} size="icon-lg" src={iconUrl} />
          {amount === null ? null : (
            <span className="tabular-nums">{amount}</span>
          )}
        </>
      )}
      {owned ? (
        <span className="text-muted-foreground">{t("offers.row.owned")}</span>
      ) : null}
    </span>
  )
}
