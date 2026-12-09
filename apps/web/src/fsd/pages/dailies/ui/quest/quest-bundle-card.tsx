import { useTranslation } from "react-i18next"
import type { QuestEventStorageModel } from "@workspace/game-catalog"

import { numberFormat } from "@/shared/lib"
import { HeroShards } from "@/features/quest-event"
import { RewardText, useEventRewardFormat } from "@/widgets/event-rewards"

type QuestBundle = NonNullable<QuestEventStorageModel["bundle"]>

/** Medals one quest can pay: 17 battles × 3. */
const MEDALS_PER_QUEST = 51

/**
 * The Quest Bundle's offer card, like Survival's Offers (feedback round 2): the US price, what the
 * purchase pays at once (alliance orbs, requisition orders, quest tokens, raid tickets) and the extra
 * hero shards it adds per medal at the end of the quest. The header's "Quest Bundle" link scrolls here.
 */
export function QuestBundleCard({
  bundle,
  heroId,
}: {
  bundle: QuestBundle
  heroId: string
}) {
  const { t, i18n } = useTranslation("quest")
  const format = useEventRewardFormat()
  const price = numberFormat(i18n.language, {
    style: "currency",
    currency: "USD",
  }).format(bundle.priceCents / 100)
  return (
    <section
      className="flex scroll-mt-24 flex-col gap-3 rounded-xl border bg-card p-4"
      data-testid="quest-bundle"
      id="quest-bundle"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-lg font-semibold">{t("bundle.title")}</h2>
        <span
          className="text-base font-semibold tabular-nums"
          data-testid="quest-bundle-price"
        >
          {price}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{t("bundle.once")}</p>
      <div className="flex flex-col gap-1.5">
        <h3 className="text-sm font-medium">{t("bundle.onPurchase")}</h3>
        <ul className="flex flex-col gap-1.5">
          {bundle.rewards.map((reward) => (
            <li key={reward.type}>
              <RewardText compact={false} format={format} rewards={[reward]} />
            </li>
          ))}
        </ul>
      </div>
      {bundle.shardsPerMedal > 0 ? (
        <p
          className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm"
          data-testid="quest-bundle-shards"
        >
          <span>{t("bundle.perMedal")}</span>
          <HeroShards heroId={heroId} shards={bundle.shardsPerMedal} sign />
          <span className="text-muted-foreground">
            {t("bundle.upTo", {
              medals: numberFormat(i18n.language).format(MEDALS_PER_QUEST),
            })}
          </span>
          <HeroShards
            heroId={heroId}
            shards={bundle.shardsPerMedal * MEDALS_PER_QUEST}
            sign
          />
        </p>
      ) : null}
    </section>
  )
}
