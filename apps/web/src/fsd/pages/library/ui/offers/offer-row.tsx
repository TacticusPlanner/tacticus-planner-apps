import { useTranslation } from "react-i18next"
import { gemIcon } from "@workspace/game-catalog"
import { Pressable } from "@workspace/ui/components/pressable"

import { useNumberFormat } from "@/shared/lib"
import { EntityIcon, TruncatedText } from "@/shared/ui"
import type { EventRewardFormat } from "@/widgets/event-rewards"

import {
  isUnpricedReward,
  offerMultiple,
  offerWorthUsd,
  rewardsByValue,
} from "../../model/offers/library-offers"
import type {
  LibraryOffer,
  LibraryOfferReward,
} from "../../model/offers/library-offers"
import type { ForYouOffer } from "../../model/offers/offer-for-you"

/** Rewards drawn in a row before "+N"; one more than this shows whole, as "+1" saves no room. */
const ROW_REWARDS = 3

/**
 * One offer in the list: its name and category, its most valuable rewards as icons with amounts,
 * and its price, Blackstone value and value for money. With the player's own values (For you), the
 * value and value for money are theirs, and the value also reads as days of their daily energy.
 * Opens the offer's details.
 */
export function OfferRow({
  offer,
  name,
  category,
  format,
  forYou,
  onOpen,
}: {
  offer: LibraryOffer
  /** The offer's shown name and category label. */
  name: string
  category: string
  format: EventRewardFormat
  forYou?: ForYouOffer
  onOpen: (button: HTMLElement) => void
}) {
  const { t } = useTranslation("library")
  const usd = useNumberFormat({ style: "currency", currency: "USD" })
  const whole = useNumberFormat({ maximumFractionDigits: 0 })
  const ratio = useNumberFormat({
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const valueBs = forYou?.valueBs ?? offer.valueBs
  const multiple = offerMultiple({
    valueBs,
    priceUsdCents: offer.priceUsdCents,
  })
  const days = forYou?.days ?? null
  const rewards = rewardsByValue(offer.rewards)
  const shown =
    rewards.length === ROW_REWARDS + 1 ? rewards : rewards.slice(0, ROW_REWARDS)
  const hidden = rewards.slice(shown.length)
  const unpriced = offer.rewards.filter(isUnpricedReward).length
  return (
    <Pressable
      aria-haspopup="dialog"
      className="flex w-full flex-col gap-2 rounded-lg border bg-card p-3 text-left sm:flex-row sm:items-center sm:gap-4"
      data-offer-id={offer.id}
      data-testid="library-offer-row"
      onClick={(event) => onOpen(event.currentTarget)}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <TruncatedText className="text-sm font-medium">{name}</TruncatedText>
        <span className="text-xs text-muted-foreground">
          {unpriced > 0
            ? `${category} · ${t("offers.row.unpriced", { count: unpriced })}`
            : category}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {shown.map((reward, index) => (
            <RewardAmount
              format={format}
              key={`${reward.type}-${index}`}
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
                  rewards: hidden
                    .map((reward) => format.reward(reward.type).label)
                    .join(", "),
                })}
              </span>
            </span>
          ) : null}
        </span>
      </span>
      <span className="grid shrink-0 grid-cols-3 items-baseline gap-3 text-right sm:w-80">
        <span className="flex flex-col">
          <span className="sr-only">{t("offers.details.price")}</span>
          <span className="text-sm">
            {offer.priceUsdCents > 0
              ? usd.format(offer.priceUsdCents / 100)
              : t("offers.row.free")}
          </span>
        </span>
        <span className="flex flex-col items-end">
          <span className="sr-only">{t("offers.details.value")}</span>
          <span className="flex items-center justify-end gap-1 text-sm">
            <EntityIcon alt="" size="icon" src={gemIcon()} />
            {whole.format(valueBs)}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("offers.row.worth", {
              worth: usd.format(offerWorthUsd({ valueBs })),
            })}
          </span>
        </span>
        <span className="flex flex-col">
          <span className="sr-only">{t("offers.details.multiple")}</span>
          <span className="text-base font-semibold">
            {multiple === null
              ? "–"
              : t("offers.row.multiple", { multiple: ratio.format(multiple) })}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("offers.row.valueForMoney")}
          </span>
          {days === null ? null : (
            <span
              className="text-xs text-muted-foreground sm:whitespace-nowrap"
              data-testid="library-offer-days"
            >
              {t("offers.row.days", {
                count: Math.round(days * 10) / 10,
                days: ratio.format(days),
              })}
            </span>
          )}
        </span>
      </span>
    </Pressable>
  )
}

/** A reward's icon and amount, its name in the icon's alt text; a reward with no icon shows its name. */
function RewardAmount({
  reward,
  format,
}: {
  reward: LibraryOfferReward
  format: EventRewardFormat
}) {
  const display = format.reward(reward.type)
  const amount =
    reward.min === reward.max
      ? format.number(reward.min)
      : `${format.number(reward.min)}–${format.number(reward.max)}`
  return (
    <span className="flex items-center gap-1 text-xs">
      {display.iconUrl === undefined ? (
        <span>
          <span className="tabular-nums">{amount}</span> {display.label}
        </span>
      ) : (
        <>
          <EntityIcon
            alt={display.label}
            size="icon-lg"
            src={display.iconUrl}
          />
          <span className="tabular-nums">{amount}</span>
        </>
      )}
    </span>
  )
}
