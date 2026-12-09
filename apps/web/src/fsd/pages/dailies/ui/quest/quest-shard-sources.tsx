import type { ReactElement } from "react"
import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import {
  campaignDescriptor,
  campaignIcon,
  shopIcon,
} from "@workspace/game-catalog"
import type { ShopShardOffer } from "@workspace/game-catalog"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { CampaignLocationName, DetailsOverlay, EntityIcon } from "@/shared/ui"
import { numberFormat, readyData, useCampaignDisplay } from "@/shared/lib"
import { toById, useCatalogDataset } from "@/shared/local-data"
import { dropRate } from "@/entities/goal-farming"
import type { FarmLocation } from "@/entities/goal-farming"
import { shopCurrencyIcon } from "@/entities/shops/reward"

/**
 * The featured hero's other regular-shard sources, opened from the Quest Bundle card (feedback
 * round 3): each campaign or campaign event node with its drop chance and energy per shard, then
 * each shop offer with its price. Reads the battle catalog only once opened.
 */
export function QuestShardSources({
  label,
  nodes,
  offers,
  trigger,
}: {
  label: string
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
      <SourcesBody nodes={nodes} offers={offers} />
    </DetailsOverlay>
  )
}

function SourcesBody({
  nodes,
  offers,
}: {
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
    () =>
      nodes.map((node) => {
        const battle = battles?.get(node.battleId)
        const rate = dropRate(node)
        return {
          node,
          battle,
          rate,
          energy:
            battle && battle.energyCost > 0 && rate > 0
              ? Math.ceil(battle.energyCost / rate)
              : null,
        }
      }),
    [battles, nodes]
  )
  return (
    <div className="flex flex-col gap-3 text-sm">
      {rows.length > 0 ? (
        <section className="flex flex-col gap-1.5">
          <h3 className="font-semibold">
            {t("quest:bundle.sources.nodesTitle")}
          </h3>
          {battles === undefined ? (
            <NodeSkeletons count={rows.length} />
          ) : (
            <ul className="flex flex-col gap-1.5">
              {rows.map(({ node, battle, rate, energy }) => {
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
                className="flex items-center gap-2"
                data-testid="quest-shard-source-shop"
                key={offer.offerId}
              >
                <EntityIcon size="icon" alt="" src={shopIcon(offer.shopId)} />
                <span className="min-w-0 flex-1">
                  {t(`shops:shopName.${offer.shopId}`, {
                    defaultValue: offer.shopId,
                  })}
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
