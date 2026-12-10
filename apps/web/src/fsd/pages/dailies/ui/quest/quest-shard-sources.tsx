import type { ReactElement } from "react"
import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import {
  campaignDescriptor,
  campaignIcon,
  energyIcon,
  shopIcon,
} from "@workspace/game-catalog"
import type { ShopShardOffer } from "@workspace/game-catalog"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { CampaignLocationName, DetailsOverlay, EntityIcon } from "@/shared/ui"
import { numberFormat, readyData, useCampaignDisplay } from "@/shared/lib"
import { toById, useCatalogDataset } from "@/shared/local-data"
import type { FarmLocation } from "@/entities/goal-farming"
import { shopCurrencyIcon } from "@/entities/shops/reward"

import { HeroShards } from "@/features/quest-event"

import {
  questShardNodeRows,
  questShopShardsToMatch,
} from "../../model/quest-shard-sources"
import type { QuestShardsToMatch } from "../../model/quest-shard-sources"

/**
 * The featured hero's other regular-shard sources, opened from the Quest Bundle card (feedback
 * round 3): each campaign or campaign event node with its drop chance and energy per shard, then
 * each shop offer with its price. Each source also says what it takes to give the bundle's shards
 * on its own, in days and energy or currency (round 4), so a rarely stocked shop reads as slow.
 * Reads the battle catalog only once opened.
 */
export function QuestShardSources({
  label,
  heroId,
  target,
  nodes,
  offers,
  trigger,
}: {
  label: string
  heroId: string
  /** The bundle's shards; 0 leaves the days and totals out. */
  target: number
  nodes: readonly FarmLocation[]
  offers: readonly ShopShardOffer[]
  trigger: ReactElement
}) {
  return (
    <DetailsOverlay
      testId="quest-shard-sources"
      title={label}
      trigger={trigger}
    >
      <SourcesBody
        heroId={heroId}
        nodes={nodes}
        offers={offers}
        target={target}
      />
    </DetailsOverlay>
  )
}

function SourcesBody({
  heroId,
  target,
  nodes,
  offers,
}: {
  heroId: string
  target: number
  nodes: readonly FarmLocation[]
  offers: readonly ShopShardOffer[]
}) {
  const { t, i18n } = useTranslation(["quest", "shops"])
  const number = numberFormat(i18n.language)
  const percent = numberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 0,
  })
  const battles = readyData(useCatalogDataset("campaign-battles", toById))
  const { campaignName, difficultyLabel } = useCampaignDisplay()
  const rows = useMemo(
    () => questShardNodeRows(nodes, battles, target),
    [battles, nodes, target]
  )
  return (
    <div className="flex flex-col gap-3 text-sm">
      {target > 0 ? (
        <p
          className="flex flex-wrap items-center gap-1 text-muted-foreground"
          data-testid="quest-shard-sources-target"
        >
          {t("quest:bundle.sources.matchIntro")}
          <HeroShards heroId={heroId} shards={target} />
        </p>
      ) : null}
      {rows.length > 0 ? (
        <section className="flex flex-col gap-1.5">
          <h3 className="font-semibold">
            {t("quest:bundle.sources.nodesTitle")}
          </h3>
          {battles === undefined ? (
            <NodeSkeletons count={rows.length} />
          ) : (
            <ul className="flex flex-col gap-1.5">
              {rows.map(({ node, battle, rate, energy, toMatch }) => {
                const descriptor = battle
                  ? campaignDescriptor(
                      battle.campaignGroupId,
                      battle.type,
                      battle.challenge
                    )
                  : undefined
                const difficulty = descriptor
                  ? difficultyLabel(descriptor)
                  : undefined
                const nodeLabel = battle
                  ? `${battle.nodeNumber}${battle.challenge ? "B" : ""}`
                  : ""
                return (
                  <li
                    className="flex items-start gap-2"
                    data-testid="quest-shard-source-node"
                    key={node.battleId}
                  >
                    <EntityIcon
                      size="icon"
                      alt=""
                      src={
                        battle
                          ? campaignIcon(
                              battle.campaignGroupId,
                              battle.type,
                              battle.challenge
                            )
                          : undefined
                      }
                    />
                    <span className="min-w-0 flex-1">
                      {descriptor ? (
                        <CampaignLocationName
                          campaignName={campaignName(descriptor)}
                          difficultyLabel={difficulty}
                          nodeLabel={
                            difficulty
                              ? `${difficulty} ${nodeLabel}`
                              : nodeLabel
                          }
                        />
                      ) : (
                        t("quest:bundle.sources.unknownNode")
                      )}
                      <span className="block text-xs text-muted-foreground tabular-nums">
                        {energy === null
                          ? t("quest:bundle.sources.chance", {
                              chance: percent.format(rate),
                            })
                          : t("quest:bundle.sources.chanceEnergy", {
                              chance: percent.format(rate),
                              energy: number.format(energy),
                            })}
                      </span>
                      <MatchLine icon={energyIcon()} toMatch={toMatch} />
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ) : null}
      {offers.length > 0 ? (
        <section className="flex flex-col gap-1.5">
          <h3 className="font-semibold">
            {t("quest:bundle.sources.shopsTitle")}
          </h3>
          <ul className="flex flex-col gap-1.5">
            {offers.map((offer) => (
              <li
                className="flex items-start gap-2"
                data-testid="quest-shard-source-shop"
                key={offer.offerId}
              >
                <EntityIcon size="icon" alt="" src={shopIcon(offer.shopId)} />
                <span className="min-w-0 flex-1">
                  {t(`shops:shopName.${offer.shopId}`, {
                    defaultValue: offer.shopId,
                  })}
                  <MatchLine
                    icon={shopCurrencyIcon(offer.cost.currency)}
                    toMatch={questShopShardsToMatch(offer, target)}
                  />
                </span>
                <span className="inline-flex items-center gap-0.5 text-muted-foreground tabular-nums">
                  {t("quest:bundle.sources.shopQty", { qty: offer.rewardQty })}
                  <EntityIcon
                    size="icon"
                    alt=""
                    src={shopCurrencyIcon(offer.cost.currency)}
                  />
                  {number.format(offer.cost.amount)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

/** "About 34 days · [energy] 2,040": one source on its own to the bundle's shards. */
function MatchLine({
  toMatch,
  icon,
}: {
  toMatch: QuestShardsToMatch | null
  icon: string | undefined
}) {
  const { t, i18n } = useTranslation("quest")
  if (toMatch === null) return null
  const number = numberFormat(i18n.language)
  return (
    <span
      className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground tabular-nums"
      data-testid="quest-shard-source-match"
    >
      <span>
        {toMatch.days === null
          ? t("bundle.sources.matchNever")
          : t("bundle.sources.matchDays", {
              count: toMatch.days,
              formatted: number.format(toMatch.days),
            })}
      </span>
      <span aria-hidden>·</span>
      <span className="inline-flex items-center gap-0.5">
        <EntityIcon size="icon-sm" alt="" src={icon} />
        {number.format(toMatch.cost)}
      </span>
    </span>
  )
}

/** Placeholder node rows while the battle catalog loads (ui-style-guide rule 11). */
function NodeSkeletons({ count }: { count: number }) {
  return (
    <ul
      className="flex flex-col gap-1.5"
      data-testid="quest-shard-source-loading"
    >
      {Array.from({ length: count }, (_, index) => (
        <li className="flex items-start gap-2" key={index}>
          <Skeleton className="size-icon shrink-0 rounded-sm" />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-3 w-24" />
          </span>
        </li>
      ))}
    </ul>
  )
}
