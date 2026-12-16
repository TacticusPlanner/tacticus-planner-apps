import { useTranslation } from "react-i18next"
import { gemIcon } from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"

import { useNumberFormat } from "@/shared/lib"
import {
  EntityIcon,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  StatTile,
} from "@/shared/ui"
import type { EventRewardFormat } from "@/widgets/event-rewards"

import {
  offerMultiple,
  offerWorthUsd,
  rewardAmount,
  rewardValueBs,
  rewardsByValue,
} from "../../model/offers/library-offers"
import type {
  LibraryOffer,
  LibraryOfferReward,
} from "../../model/offers/library-offers"
import {
  SURPLUS_SHARD_BS,
  forYouRewardsByValue,
} from "../../model/offers/offer-for-you"
import type {
  ForYouOffer,
  ForYouReward,
} from "../../model/offers/offer-for-you"
import { OfferPrice } from "./offer-price"

/** The bonus rewards an expanded reward can come from, each with its own line of copy. */
const VIA_KEYS = [
  "lhe_bundle_bonus",
  "battlePassPremium",
  "battlePassExtraPremium",
  "battlePassFree",
] as const

type DetailsProps = {
  offer: LibraryOffer | undefined
  /** The shown name and category label of an offer. */
  nameOf: (offer: LibraryOffer) => string
  categoryLabel: (category: string) => string
  format: EventRewardFormat
  /** The player's own values (For you prices); list prices without. */
  forYou?: ForYouOffer
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus?: (event: Event) => void
}

/**
 * An offer's details (kept in `?offer=`): its price, value and value for money, then every reward
 * with its amount, Blackstone price and where that price comes from, most valuable first. With the
 * player's own values (For you), the value, rewards and value for money are theirs, and the value
 * also reads as days of their daily energy.
 */
export function OfferDetailsDialog(props: DetailsProps) {
  const { offer, onOpenChange, onCloseAutoFocus } = props
  return (
    <ResponsiveDialog
      onCloseAutoFocus={onCloseAutoFocus}
      onOpenChange={onOpenChange}
      open={offer !== undefined}
      width="form"
    >
      {offer ? <DetailsContent {...props} offer={offer} /> : null}
    </ResponsiveDialog>
  )
}

function DetailsContent({
  offer,
  nameOf,
  categoryLabel,
  format,
  forYou,
  onOpenChange,
}: DetailsProps & { offer: LibraryOffer }) {
  const { t } = useTranslation("library")
  const usd = useNumberFormat({ style: "currency", currency: "USD" })
  const whole = useNumberFormat({ maximumFractionDigits: 0 })
  const ratio = useNumberFormat({
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  })
  const oneDecimal = useNumberFormat({ maximumFractionDigits: 1 })
  const valueBs = forYou?.valueBs ?? offer.valueBs
  const multiple = offerMultiple({ ...offer, valueBs })
  const days = forYou?.days ?? null
  return (
    <>
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{nameOf(offer)}</ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {categoryLabel(offer.category)}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody className="gap-5">
        <div
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          data-testid="library-offer-summary"
        >
          <StatTile
            valueClassName="text-lg"
            label={t("offers.details.price")}
            value={<OfferPrice format={format} offer={offer} withBs />}
          />
          <StatTile
            valueClassName="text-lg"
            label={
              forYou
                ? t("offers.details.valueForYou")
                : t("offers.details.value")
            }
            value={
              <span className="flex items-center gap-1">
                <EntityIcon alt="" size="icon" src={gemIcon()} />
                {whole.format(valueBs)}
              </span>
            }
          />
          <StatTile
            valueClassName="text-lg"
            label={t("offers.details.worth")}
            value={usd.format(offerWorthUsd({ valueBs }))}
          />
          <StatTile
            valueClassName="text-lg"
            label={t("offers.details.multiple")}
            value={
              multiple === null
                ? "–"
                : t("offers.row.multiple", { multiple: ratio.format(multiple) })
            }
          />
        </div>
        {days === null ? null : (
          <p
            className="text-sm text-muted-foreground"
            data-testid="library-offer-days"
          >
            {t("offers.details.days", {
              count: Math.round(days * 10) / 10,
              days: oneDecimal.format(days),
            })}
          </p>
        )}
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("offers.details.rewards")}</h3>
          <ul
            className="flex flex-col divide-y"
            data-testid="library-offer-rewards"
          >
            {forYou
              ? forYouRewardsByValue(forYou.rewards).map((mine, index) => (
                  <RewardLine
                    format={format}
                    key={`${mine.reward.type}-${index}`}
                    mine={mine}
                    reward={mine.reward}
                  />
                ))
              : rewardsByValue(offer.rewards).map((reward, index) => (
                  <RewardLine
                    format={format}
                    key={`${reward.type}-${index}`}
                    reward={reward}
                  />
                ))}
          </ul>
        </section>
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        <Button onClick={() => onOpenChange(false)} variant="outline">
          {t("offers.details.close")}
        </Button>
      </ResponsiveDialogFooter>
    </>
  )
}

/**
 * A reward's icon, name and price basis, then its total in Blackstone and amount × price. With the
 * player's own value (`mine`), the total and the price are theirs and the basis says why.
 */
function RewardLine({
  reward,
  mine,
  format,
}: {
  reward: LibraryOfferReward
  mine?: ForYouReward
  format: EventRewardFormat
}) {
  const { t } = useTranslation("library")
  const whole = useNumberFormat({ maximumFractionDigits: 0 })
  const price = useNumberFormat({ maximumFractionDigits: 2 })
  const display = format.reward(reward.type)
  const amount =
    reward.min === reward.max
      ? format.number(reward.min)
      : `${format.number(reward.min)}–${format.number(reward.max)}`
  const total = mine ? mine.valueBs : rewardValueBs(reward)
  const viaKey = VIA_KEYS.find((key) => key === reward.via)
  // A subscription's daily delivery: the amount is the total over its days.
  const days = reward.days ?? null
  const via =
    days === null
      ? viaKey
        ? t(`offers.details.via.${viaKey}`)
        : undefined
      : t("offers.details.via.subscription", {
          count: days,
          perDay: format.number(rewardAmount(reward) / days),
        })
  const needed = format.number(mine?.needed ?? 0)
  const forYouBases = {
    goal: () => t("offers.details.forYou.goal", { needed }),
    surplus: () => t("offers.details.forYou.surplus"),
    goalAndSurplus: () => t("offers.details.forYou.goalAndSurplus", { needed }),
    energy: () => t("offers.details.forYou.energy"),
  }
  const basis =
    mine && mine.basis !== "list"
      ? forYouBases[mine.basis]()
      : t(`offers.details.basis.${reward.basis}`)
  const unitPrice =
    mine && total !== null ? total / rewardAmount(reward) : reward.bs
  const each =
    mine?.basis === "goalAndSurplus"
      ? t("offers.details.eachSplit", {
          needed,
          price: price.format(mine.shardBs ?? 0),
          rest: format.number(rewardAmount(reward) - (mine.needed ?? 0)),
          restPrice: price.format(SURPLUS_SHARD_BS),
        })
      : t("offers.details.each", {
          amount,
          price: price.format(unitPrice ?? 0),
        })
  return (
    <li
      className="flex items-center gap-3 py-2"
      data-basis={mine?.basis ?? reward.basis}
      data-testid="library-offer-reward"
    >
      <EntityIcon alt="" size="icon-lg" src={display.iconUrl} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm">
          {amount} {display.label}
        </span>
        <span className="text-xs text-muted-foreground">
          {via === undefined ? basis : `${basis} · ${via}`}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        {total === null ? (
          <span className="text-sm text-muted-foreground">
            {t("offers.details.unpriced")}
          </span>
        ) : (
          <>
            <span className="flex items-center gap-1 text-sm">
              <EntityIcon alt="" size="icon" src={gemIcon()} />
              {whole.format(total)}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {each}
            </span>
          </>
        )}
      </span>
    </li>
  )
}
