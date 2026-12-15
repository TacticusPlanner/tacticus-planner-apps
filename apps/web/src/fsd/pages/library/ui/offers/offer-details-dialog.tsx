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
  rewardValueBs,
  rewardsByValue,
} from "../../model/offers/library-offers"
import type {
  LibraryOffer,
  LibraryOfferReward,
} from "../../model/offers/library-offers"

/** The bonus rewards an expanded reward can come from, each with its own line of copy. */
const VIA_KEYS = [
  "lhe_bundle_bonus",
  "battlePassPremium",
  "battlePassExtraPremium",
] as const

type DetailsProps = {
  offer: LibraryOffer | undefined
  /** The shown name and category label of an offer. */
  nameOf: (offer: LibraryOffer) => string
  categoryLabel: (category: string) => string
  format: EventRewardFormat
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus?: (event: Event) => void
}

/**
 * An offer's details (kept in `?offer=`): its price, value and value for money, then every reward
 * with its amount, Blackstone price and where that price comes from, most valuable first.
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
  onOpenChange,
}: DetailsProps & { offer: LibraryOffer }) {
  const { t } = useTranslation("library")
  const usd = useNumberFormat({ style: "currency", currency: "USD" })
  const whole = useNumberFormat({ maximumFractionDigits: 0 })
  const ratio = useNumberFormat({
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  })
  const multiple = offerMultiple(offer)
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
            value={
              offer.priceUsdCents > 0
                ? usd.format(offer.priceUsdCents / 100)
                : t("offers.row.free")
            }
          />
          <StatTile
            valueClassName="text-lg"
            label={t("offers.details.value")}
            value={
              <span className="flex items-center gap-1">
                <EntityIcon alt="" size="icon" src={gemIcon()} />
                {whole.format(offer.valueBs)}
              </span>
            }
          />
          <StatTile
            valueClassName="text-lg"
            label={t("offers.details.worth")}
            value={usd.format(offerWorthUsd(offer))}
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
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("offers.details.rewards")}</h3>
          <ul
            className="flex flex-col divide-y"
            data-testid="library-offer-rewards"
          >
            {rewardsByValue(offer.rewards).map((reward, index) => (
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

/** A reward's icon, name and price basis, then its total in Blackstone and amount × price. */
function RewardLine({
  reward,
  format,
}: {
  reward: LibraryOfferReward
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
  const total = rewardValueBs(reward)
  const viaKey = VIA_KEYS.find((key) => key === reward.via)
  const via = viaKey ? t(`offers.details.via.${viaKey}`) : undefined
  const basis = t(`offers.details.basis.${reward.basis}`)
  return (
    <li
      className="flex items-center gap-3 py-2"
      data-basis={reward.basis}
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
              {t("offers.details.each", {
                amount,
                price: price.format(reward.bs ?? 0),
              })}
            </span>
          </>
        )}
      </span>
    </li>
  )
}
