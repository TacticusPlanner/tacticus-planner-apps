import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import type { QuestEventStorageModel } from "@workspace/game-catalog"
import type { Progression } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"

import { CompactProgression } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"
import { useUnitShopShardSupply } from "@/entities/goal-farming"
import type { FarmLocation } from "@/entities/goal-farming"
import {
  HeroShards,
  MEDALS_PER_QUEST,
  ShardMeaningResult,
} from "@/features/quest-event"
import type { ShardMeaning } from "@/features/quest-event"
import { RewardText, useEventRewardFormat } from "@/widgets/event-rewards"

import { questShopShardOffers } from "../../model/quest-shard-sources"

import { QuestShardSources } from "./quest-shard-sources"

type QuestBundle = NonNullable<QuestEventStorageModel["bundle"]>

/** Where the quest's full shards take the hero, without and with the bundle (feedback round 3). */
export type QuestBundleProgress = {
  /** The hero's progression now; null when not owned. */
  current: Progression | null
  plain: ShardMeaning
  bundle: ShardMeaning
}

/**
 * The Quest Bundle's offer card, like Survival's Offers (feedback round 2): the US price, what the
 * purchase pays at once (alliance orbs, requisition orders, quest tokens, raid tickets) and the extra
 * hero shards it adds per medal at the end of the quest. The header's "Quest Bundle" link scrolls here.
 * Feedback round 3: the hero's progression now and where the quest takes it, without and with the
 * bundle, and the hero's other shard sources, whose details (the Raids material details) open on tap.
 */
export function QuestBundleCard({
  bundle,
  heroId,
  heroName,
  progress = null,
  shardNodes = null,
}: {
  bundle: QuestBundle
  heroId: string
  heroName: string
  /** Null without synced player data. */
  progress?: QuestBundleProgress | null
  /** The hero's campaign (and campaign event) nodes that drop regular shards; null while the
   *  catalog loads. */
  shardNodes?: readonly FarmLocation[] | null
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
      {progress ? (
        <BundleProgress heroName={heroName} progress={progress} />
      ) : null}
      {shardNodes === null ? null : (
        <BundleSources
          heroId={heroId}
          heroName={heroName}
          nodes={shardNodes}
          target={bundle.shardsPerMedal * MEDALS_PER_QUEST}
        />
      )}
    </section>
  )
}

function ProgressRow({
  label,
  value,
  testId,
}: {
  label: string
  value: ReactNode
  testId: string
}) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex items-center" data-testid={testId}>
        {value ?? "–"}
      </dd>
    </>
  )
}

function BundleProgress({
  heroName,
  progress,
}: {
  heroName: string
  progress: QuestBundleProgress
}) {
  const { t } = useTranslation("quest")
  return (
    <div className="flex flex-col gap-1.5" data-testid="quest-bundle-progress">
      <h3 className="text-sm font-medium">
        {t("bundle.progress.title", { hero: heroName })}
      </h3>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 text-sm">
        <ProgressRow
          label={t("bundle.progress.now")}
          testId="quest-bundle-progress-now"
          value={
            progress.current ? (
              <CompactProgression value={progress.current} />
            ) : (
              t("header.notOwned")
            )
          }
        />
        <ProgressRow
          label={t("bundle.progress.quest")}
          testId="quest-bundle-progress-quest"
          value={<ShardMeaningResult meaning={progress.plain} />}
        />
        <ProgressRow
          label={t("bundle.progress.withBundle")}
          testId="quest-bundle-progress-bundle"
          value={<ShardMeaningResult meaning={progress.bundle} />}
        />
      </dl>
    </div>
  )
}

/** The hero's other regular-shard sources: campaign (and campaign event) nodes, shop offers. */
function BundleSources({
  heroId,
  heroName,
  nodes,
  target,
}: {
  heroId: string
  heroName: string
  nodes: readonly FarmLocation[]
  /** The bundle's shards, which each source is measured against. */
  target: number
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  const { offers } = useUnitShopShardSupply(heroId)
  if (!offers) return null
  const shopOffers = questShopShardOffers(offers)
  const sources = { nodes: nodes.length, shops: shopOffers.length }
  const parts = [
    sources.nodes > 0
      ? t("bundle.sources.nodes", {
          count: sources.nodes,
          formatted: number.format(sources.nodes),
        })
      : null,
    sources.shops > 0
      ? t("bundle.sources.shops", {
          count: sources.shops,
          formatted: number.format(sources.shops),
        })
      : null,
  ].filter((part) => part !== null)
  const label = t("bundle.sources.label", { hero: heroName })
  return (
    <div className="flex flex-col gap-1" data-testid="quest-bundle-sources">
      <h3 className="text-sm font-medium">{t("bundle.sources.title")}</h3>
      {parts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("bundle.sources.none")}
        </p>
      ) : (
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          <span className="tabular-nums">{parts.join(" · ")}</span>
          <QuestShardSources
            heroId={heroId}
            label={label}
            nodes={nodes}
            target={target}
            offers={shopOffers}
            trigger={
              <Button
                className="h-auto p-0"
                data-testid="quest-bundle-sources-details"
                size="xs"
                variant="link"
              >
                {t("bundle.sources.details")}
              </Button>
            }
          />
        </p>
      )}
    </div>
  )
}
