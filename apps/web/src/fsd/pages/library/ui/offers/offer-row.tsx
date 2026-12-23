import { useTranslation } from "react-i18next"
import { Pressable } from "@workspace/ui/components/pressable"

import { useNumberFormat } from "@/shared/lib"
import { EntityIcon, TruncatedText } from "@/shared/ui"

import {
  dealDays,
  dealRewards,
  dealValue,
  ownedRewards,
} from "../../model/offers/offer-deals"
import type {
  DealReward,
  ForYouValues,
  OfferDeal,
} from "../../model/offers/offer-deals"
import type { OfferRewardFormat } from "../../model/offers/use-library-offers"
import { DealPrice } from "./offer-price"
import { OfferVerdictBadge } from "./offer-value"
import { useOfferMultipleText, useOfferPriceText } from "./use-offer-texts"

/** Rewards drawn in a row before "+N"; one more than this shows whole, as "+1" saves no room. */
const ROW_REWARDS = 3

/**
 * One deal in the list: its name and category, the sizes the game sells it in, its most valuable
 * rewards as icons with amounts, its price and how many times that it is worth, with a verdict. With
 * the player's own values (For you), the worth is theirs and also reads as days of their daily
 * energy. Opens the offer's details.
 */
export function OfferRow({
  deal,
  name,
  category,
  format,
  forYou,
  onOpen,
}: {
  deal: OfferDeal
  /** The offer's shown name and category label. */
  name: string
  category: string
  format: OfferRewardFormat
  forYou?: ForYouValues
  onOpen: (button: HTMLElement) => void
}) {
  const { t } = useTranslation("library")
  const decimal = useNumberFormat({
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const priceText = useOfferPriceText(format)
  const multipleText = useOfferMultipleText()
  const value = dealValue(deal, forYou)
  const multiple = multipleText(value)
  const days = dealDays(deal, forYou)
  const prices = [...new Set(deal.sizes.map(priceText))]
  const rewards = dealRewards(deal)
  const owned = ownedRewards(deal, forYou)
  const shown =
    rewards.length === ROW_REWARDS + 1 ? rewards : rewards.slice(0, ROW_REWARDS)
  const hidden = rewards.slice(shown.length)
  return (
    <Pressable
      aria-haspopup="dialog"
      className="flex w-full flex-col gap-2 rounded-lg border bg-card p-3 text-left sm:flex-row sm:items-center sm:gap-4"
      data-offer-id={deal.offer.id}
      data-testid="library-offer-row"
      onClick={(event) => onOpen(event.currentTarget)}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <TruncatedText className="text-sm font-medium">{name}</TruncatedText>
        <span className="text-xs text-muted-foreground">{category}</span>
        {deal.sizes.length > 1 ? (
          <span
            className="text-xs text-muted-foreground"
            data-testid="library-offer-sizes"
          >
            {prices.length > 1
              ? t("offers.row.sizes", { prices: prices.join(", ") })
              : t("offers.row.versions", { count: deal.sizes.length })}
          </span>
        ) : null}
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {shown.map((reward) => (
            <RewardAmount
              format={format}
              key={reward.type}
              owned={owned.has(reward.type)}
              reward={reward}
            />
          ))}
          {hidden.length > 0 ? (
            <span className="text-xs text-muted-foreground">
              <span aria-hidden>
                {t("offers.row.moreRewards", { count: hidden.length })}
              </span>
              {/* The row is one button, so the hidden rewards are named in its accessible name. */}
              <span className="sr-only">
                {t("offers.row.hiddenRewards", {
                  rewards: [
                    ...new Set(
                      hidden.map(
                        ({ type, max }) => format.reward(type, max).label
                      )
                    ),
                  ].join(", "),
                })}
              </span>
            </span>
          ) : null}
        </span>
      </span>
      <span className="flex shrink-0 items-start justify-between gap-4 sm:w-80 sm:justify-end">
        <span className="text-sm sm:flex-1 sm:text-right">
          <span className="sr-only">{t("offers.details.price")}</span>
          <DealPrice deal={deal} format={format} />
        </span>
        <span className="flex flex-col items-end text-right sm:w-44">
          {multiple === null ? null : (
            <>
              <span className="sr-only">{t("offers.details.multiple")}</span>
              <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                {value.state === "valued" && value.verdict !== null ? (
                  <OfferVerdictBadge verdict={value.verdict} />
                ) : null}
                <span
                  className={
                    value.state === "valued"
                      ? "text-base font-semibold"
                      : "text-sm text-muted-foreground"
                  }
                  data-testid="library-offer-multiple"
                >
                  {multiple}
                </span>
              </span>
              {forYou === undefined || value.state !== "valued" ? null : (
                <span className="text-xs text-muted-foreground">
                  {t("offers.row.forYou")}
                </span>
              )}
            </>
          )}
          {days === null ? null : (
            <span
              className="text-xs text-muted-foreground"
              data-testid="library-offer-days"
            >
              {t("offers.row.days", {
                count: Math.round(days.max * 10) / 10,
                days:
                  decimal.format(days.min) === decimal.format(days.max)
                    ? decimal.format(days.max)
                    : `${decimal.format(days.min)}–${decimal.format(days.max)}`,
              })}
            </span>
          )}
        </span>
      </span>
    </Pressable>
  )
}

/**
 * A reward's icon and amount, its name in the icon's alt text; a reward with no icon shows its name,
 * and the unlock of a hero the player has says "Owned".
 */
function RewardAmount({
  reward,
  format,
  owned,
}: {
  reward: DealReward
  format: OfferRewardFormat
  owned: boolean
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
