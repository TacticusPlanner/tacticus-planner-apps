import { useTranslation } from "react-i18next"
import { useIsAuthenticated } from "@azure/msal-react"
import { Link } from "react-router"
import { gemIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import { useNumberFormat } from "@/shared/lib"
import {
  EntityIcon,
  FilterField,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  StatTile,
} from "@/shared/ui"

import {
  isFreeOffer,
  offerWorthUsd,
  rewardAmount,
  rewardValueBs,
  rewardsByValue,
} from "../../model/offers/library-offers"
import type {
  LibraryOffer,
  LibraryOfferReward,
} from "../../model/offers/library-offers"
import { dealValue, sizeLabels } from "../../model/offers/offer-deals"
import type { ForYouValues, OfferDeal } from "../../model/offers/offer-deals"
import { offerEvent } from "../../model/offers/offer-events"
import { forYouRewardsByValue } from "../../model/offers/offer-for-you"
import type { ForYouReward } from "../../model/offers/offer-for-you"
import { offerEventPage } from "../../model/offers/offer-links"
import { offerRewardUnit } from "../../model/offers/offer-reward-kinds"
import { offerEventKindIcon } from "../../model/offers/use-library-offers"
import type {
  OfferRewardFormat,
  useLibraryOffers,
} from "../../model/offers/use-library-offers"
import { OfferPrice } from "./offer-price"
import { OfferVerdictBadge } from "./offer-value"
import { useOfferMultipleText, useOfferPriceText } from "./use-offer-texts"

/** The bonus rewards an expanded reward can come from, each with its own line of copy. */
const VIA_KEYS = [
  "lhe_bundle_bonus",
  "battlePassPremium",
  "battlePassExtraPremium",
  "battlePassFree",
] as const

/** An offer links to the units it pays, up to this many (a pool of heroes is not about any of them). */
const UNIT_LINKS = 2

type DetailsProps = {
  data: ReturnType<typeof useLibraryOffers>
  deal: OfferDeal | undefined
  /** The size shown, by its offer id. */
  sizeId: string
  onSizeChange: (offerId: string) => void
  /** The player's own values (For you prices); list prices without. */
  forYou?: ForYouValues
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus?: (event: Event) => void
}

/**
 * An offer's details (kept in `?offer=`): the size to look at when the deal has several, its price,
 * value and verdict, then every reward with its amount, Blackstone price and where that price comes
 * from, most valuable first, and links to the units and the event it is about. With the player's own
 * values (For you), the value and rewards are theirs, and the value also reads as days of their daily
 * energy.
 */
export function OfferDetailsDialog(props: DetailsProps) {
  const { deal, onOpenChange, onCloseAutoFocus } = props
  return (
    <ResponsiveDialog
      onCloseAutoFocus={onCloseAutoFocus}
      onOpenChange={onOpenChange}
      open={deal !== undefined}
      width="form"
    >
      {deal ? <DetailsContent {...props} deal={deal} /> : null}
    </ResponsiveDialog>
  )
}

function DetailsContent({
  data,
  deal,
  sizeId,
  onSizeChange,
  forYou,
  onOpenChange,
}: DetailsProps & { deal: OfferDeal }) {
  const { t } = useTranslation("library")
  const usd = useNumberFormat({ style: "currency", currency: "USD" })
  const whole = useNumberFormat({ maximumFractionDigits: 0 })
  const oneDecimal = useNumberFormat({
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const multipleText = useOfferMultipleText()
  const { formatOf, nameOf, categoryLabel } = data
  const offer = deal.sizes.find((size) => size.id === sizeId) ?? deal.offer
  const format = formatOf(offer)
  const mine = forYou?.get(offer.id)
  const valueBs = mine?.valueBs ?? offer.valueBs
  const value = dealValue({ ...deal, offer, sizes: [offer] }, forYou)
  const priced = value.state !== "unvalued"
  // The player earns an event's currency by playing, so its chests are not judged against a price.
  const isChest = value.state === "eventChest"
  const days = mine?.days ?? null
  return (
    <>
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{nameOf(offer)}</ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {categoryLabel(offer.category)}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody className="gap-5">
        {deal.sizes.length > 1 ? (
          <SizeField
            deal={deal}
            format={format}
            onChange={onSizeChange}
            value={offer.id}
          />
        ) : null}
        <div
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          data-testid="library-offer-summary"
        >
          <StatTile
            label={t("offers.details.price")}
            value={
              isChest && isFreeOffer(offer) ? (
                "–"
              ) : (
                <OfferPrice format={format} offer={offer} withBs={!isChest} />
              )
            }
            valueClassName="text-lg"
          />
          {isChest ? null : (
            <StatTile
              caption={
                value.state === "valued" &&
                value.verdict !== null &&
                value.verdict !== "mixed" ? (
                  <OfferVerdictBadge verdict={value.verdict} />
                ) : undefined
              }
              label={t("offers.details.multiple")}
              value={multipleText(value) ?? "–"}
              valueClassName="text-lg"
            />
          )}
          <StatTile
            label={
              mine ? t("offers.details.valueForYou") : t("offers.details.value")
            }
            value={
              priced ? (
                <span className="flex items-center gap-1">
                  <EntityIcon alt="" size="icon" src={gemIcon()} />
                  {whole.format(valueBs)}
                </span>
              ) : (
                "–"
              )
            }
            valueClassName="text-lg"
          />
          {isChest ? null : (
            <StatTile
              label={t("offers.details.worth")}
              value={priced ? usd.format(offerWorthUsd({ valueBs })) : "–"}
              valueClassName="text-lg"
            />
          )}
        </div>
        {days === null ? null : (
          <p
            className="text-sm text-muted-foreground"
            data-testid="library-offer-details-days"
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
            {mine
              ? forYouRewardsByValue(mine.rewards).map((line, index) => (
                  <RewardLine
                    format={format}
                    key={`${line.reward.type}-${index}`}
                    mine={line}
                    reward={line.reward}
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
        <OfferLinks data={data} offer={offer} />
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        <Button onClick={() => onOpenChange(false)} variant="outline">
          {t("offers.details.close")}
        </Button>
      </ResponsiveDialogFooter>
    </>
  )
}

/** Which of the deal's sizes to look at: the one the game shows the player is theirs to know. */
function SizeField({
  deal,
  format,
  value,
  onChange,
}: {
  deal: OfferDeal
  format: OfferRewardFormat
  value: string
  onChange: (offerId: string) => void
}) {
  const { t } = useTranslation("library")
  const whole = useNumberFormat({ maximumFractionDigits: 0 })
  const priceText = useOfferPriceText(format)
  const labels = sizeLabels(deal.sizes, {
    price: priceText,
    priceAndValue: (offer) =>
      t("offers.details.sizeOption", {
        price: priceText(offer),
        value: whole.format(offer.valueBs),
      }),
    numbered: (size, number) =>
      t("offers.details.sizeNumbered", { size, number }),
  })
  return (
    <FilterField label={t("offers.details.size")}>
      {({ id }) => (
        <>
          <Select onValueChange={onChange} value={value}>
            <SelectTrigger
              className="w-full sm:w-72"
              data-testid="library-offer-size"
              id={id}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start" position="popper">
              {deal.sizes.map((size, index) => (
                <SelectItem key={size.id} value={size.id}>
                  {labels[index]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {t("offers.details.sizesNote")}
          </p>
        </>
      )}
    </FilterField>
  )
}

/** The Library pages of the units the offer pays, and the planner's page for its event. */
function OfferLinks({
  data,
  offer,
}: {
  data: DetailsProps["data"]
  offer: LibraryOffer
}) {
  const { t } = useTranslation(["library", "common", "dailies"])
  const isAuthenticated = useIsAuthenticated()
  const { eventHero, unitName, unitPath, unitIcon } = data
  const event = offerEvent(offer)
  const hero = event === null ? undefined : eventHero(event)
  const paid = [
    ...new Set(
      offer.rewards.flatMap((reward) => offerRewardUnit(reward.type) ?? [])
    ),
  ]
  const units = paid.length <= UNIT_LINKS ? paid : []
  const eventPage =
    event === null ? undefined : offerEventPage(event, hero, isAuthenticated)
  if (units.length === 0 && eventPage === undefined) return null
  return (
    <div className="flex flex-wrap gap-2" data-testid="library-offer-links">
      {units.map((unit) => (
        <Button asChild key={unit} variant="outline">
          <Link to={unitPath(unit)}>
            <EntityIcon alt="" size="icon" src={unitIcon(unit as UnitId)} />
            {t("offers.details.openUnit", { unit: unitName(unit) })}
          </Link>
        </Button>
      ))}
      {event !== null && eventPage !== undefined ? (
        <Button asChild variant="outline">
          <Link to={eventPage.path}>
            <EntityIcon
              alt=""
              size="icon"
              src={offerEventKindIcon(event.kind)}
            />
            {t("offers.details.openEvent", { event: t(eventPage.labelKey) })}
          </Link>
        </Button>
      ) : null}
    </div>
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
  format: OfferRewardFormat
}) {
  const { t } = useTranslation("library")
  const whole = useNumberFormat({ maximumFractionDigits: 0 })
  const price = useNumberFormat({ maximumFractionDigits: 2 })
  const display = format.reward(reward.type, reward.max)
  const amount = format.amount(reward)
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
  const isShard = reward.type.startsWith("shards_")
  const needs = {
    needed: format.number(mine?.needed ?? 0),
    amount: format.number(rewardAmount(reward)),
  }
  const forYouBases = {
    goal: () =>
      t(`offers.details.forYou.${isShard ? "goalShards" : "goal"}`, needs),
    surplus: () =>
      t(`offers.details.forYou.${isShard ? "surplusShards" : "surplus"}`),
    goalAndSurplus: () =>
      t(
        `offers.details.forYou.${isShard ? "goalAndSurplusShards" : "goalAndSurplus"}`,
        needs
      ),
    energy: () => t("offers.details.forYou.energy"),
    owned: () => t("offers.details.forYou.owned"),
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
          needed: needs.needed,
          price: price.format(mine.neededBs ?? 0),
          rest: format.number(rewardAmount(reward) - (mine.needed ?? 0)),
          restPrice: price.format(mine.surplusBs ?? 0),
        })
      : t("offers.details.each", {
          amount: amount ?? format.number(rewardAmount(reward)),
          price: price.format(unitPrice ?? 0),
        })
  return (
    <li
      className="flex items-center gap-3 py-2"
      data-basis={mine?.basis ?? reward.basis}
      data-testid="library-offer-reward"
    >
      {/* The box stays for a reward with no art, so the names line up. */}
      <span className="flex size-icon-lg shrink-0">
        <EntityIcon alt="" size="icon-lg" src={display.iconUrl} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm">
          {amount === null ? display.label : `${amount} ${display.label}`}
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
