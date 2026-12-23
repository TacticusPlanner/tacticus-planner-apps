import { useTranslation } from "react-i18next"
import { Pressable } from "@workspace/ui/components/pressable"

import { useNumberFormat } from "@/shared/lib"

import { chestRewards } from "../../model/offers/offer-deals"
import type { OfferDeal } from "../../model/offers/offer-deals"
import type { OfferRewardFormat } from "../../model/offers/use-library-offers"
import { CostAmount } from "./offer-price"
import { RewardAmount } from "./offer-reward-amount"

/**
 * One chest of an event's chain: its name, every reward, what it costs in the event's currency and
 * what the chain costs up to it. The player earns that currency by playing, so there is no verdict.
 * Opens the chest's details.
 */
export function ChestRow({
  deal,
  name,
  total,
  format,
  onOpen,
}: {
  deal: OfferDeal
  name: string
  /** The currency this chest and the ones before it take. */
  total: number
  format: OfferRewardFormat
  onOpen: (button: HTMLElement) => void
}) {
  const { t } = useTranslation("library")
  const count = useNumberFormat()
  return (
    <Pressable
      aria-haspopup="dialog"
      className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border bg-card px-3 py-2 text-left"
      data-offer-id={deal.offer.id}
      data-testid="library-offer-row"
      onClick={(event) => onOpen(event.currentTarget)}
    >
      <span className="min-w-0 flex-1 text-sm font-medium sm:w-32 sm:flex-none">
        {name}
      </span>
      {/* A chest of an event the game data has no costs for says nothing, not "Free". */}
      {total > 0 ? (
        <span className="flex flex-col items-end text-sm tabular-nums sm:order-last sm:w-28">
          <span className="sr-only">{t("offers.details.price")}</span>
          <CostAmount format={format} offer={deal.offer} />
          <span
            className="text-xs text-muted-foreground"
            data-testid="library-offer-chest-total"
          >
            {t("offers.chests.upToHere", { total: count.format(total) })}
          </span>
        </span>
      ) : null}
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 max-sm:basis-full sm:min-w-0 sm:flex-1">
        {chestRewards(deal).map((reward) => (
          <RewardAmount format={format} key={reward.type} reward={reward} />
        ))}
      </span>
    </Pressable>
  )
}
