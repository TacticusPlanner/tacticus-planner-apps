import { useTranslation } from "react-i18next"
import { InfoIcon } from "lucide-react"
import {
  chestIcon,
  questEventPointsIcon,
  rarityIcon,
} from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { EntityIcon, HintTrigger } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import type { QuestReadiness } from "../model/quest-readiness"
import { HeroShards } from "./quest-hero-payoff"

export type QuestReadinessView =
  | { status: "loading" }
  | { status: "unsynced" }
  | { status: "unknown" }
  | {
      status: "ready"
      readiness: QuestReadiness
      /** Crates in the quest, or null while they load. */
      crateCount: number | null
      /** Shards the projected medals pay (no bundle). */
      shards: number
    }

/**
 * "What can I clear?" (Quest rework, item 1): with no input, how many battles the synced roster
 * clears at each tier's cap, per tier (a tap scrolls to the tier's battles), and the points, crates
 * and shards that adds up to, as an at least–at most range: unit power predicts a 3-medal clear,
 * not Lightning Victory or play-dependent objectives (feedback round 2). A rough estimate, labelled
 * so. Without a roster it asks for a sync; without enemy data it says so.
 */
export function QuestReadinessCard({
  view,
  compact,
  heroId,
  onTier,
}: {
  view: QuestReadinessView
  compact: boolean
  /** The featured hero, for the shard icon; without it shards read as a word. */
  heroId?: string | null
  /** Scrolls to the tier's battles in the battle list (feedback round 2). */
  onTier?: (tier: Rarity) => void
}) {
  const { t, i18n } = useTranslation(["quest", "progression"])
  const number = numberFormat(i18n.language)
  const body = (() => {
    switch (view.status) {
      case "loading":
        return <Skeleton className="h-16 w-full" />
      case "unsynced":
        return (
          <p className="text-sm text-muted-foreground">
            {t("quest:readiness.sync")}
          </p>
        )
      case "unknown":
        return (
          <p className="text-sm text-muted-foreground">
            {t("quest:readiness.unknown")}
          </p>
        )
      case "ready": {
        const { readiness, crateCount, shards } = view
        const most = readiness.projection.score
        const least = readiness.least.score
        const rangeHint = (
          <HintTrigger
            className="text-muted-foreground"
            data-testid="quest-readiness-range-hint"
            hint={
              <span className="flex flex-col gap-1">
                <span>{t("quest:readiness.leastHint")}</span>
                <span>{t("quest:readiness.mostHint")}</span>
              </span>
            }
            label={t("quest:readiness.rangeLabel")}
            touchTarget
          >
            <InfoIcon aria-hidden className="size-icon-sm" />
          </HintTrigger>
        )
        return (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p
                className="flex items-baseline gap-1.5 tabular-nums"
                data-testid="quest-readiness-cleared"
              >
                <span className="sr-only">
                  {t("quest:readiness.cleared", {
                    cleared: number.format(readiness.cleared),
                    total: number.format(readiness.total),
                  })}
                </span>
                <span aria-hidden className="text-xl font-semibold">
                  {number.format(readiness.cleared)}
                </span>
                <span aria-hidden className="text-muted-foreground">
                  {t("quest:readiness.ofBattles", {
                    total: number.format(readiness.total),
                  })}
                </span>
              </p>
              <span
                className="inline-flex items-center gap-1 text-sm"
                data-testid="quest-readiness-shards"
              >
                {heroId ? (
                  <HeroShards heroId={heroId} shards={shards} sign />
                ) : (
                  t("quest:readiness.shards", {
                    shards: number.format(shards),
                  })
                )}
                {rangeHint}
              </span>
            </div>
            <BattleStrip onTier={onTier} tiers={readiness.tiers} />
            <ul className="flex flex-col gap-2">
              <RangeMeter
                icon={questEventPointsIcon()}
                label={t("quest:readiness.pointsLabel")}
                least={least.total}
                max={most.max}
                most={most.total}
                testId="quest-readiness-points"
              />
              {crateCount === null ? null : (
                <RangeMeter
                  icon={chestIcon("wood")}
                  label={t("quest:readiness.cratesLabel")}
                  least={least.cratesOpened}
                  max={crateCount}
                  most={most.cratesOpened}
                  testId="quest-readiness-crates"
                />
              )}
            </ul>
            {readiness.unknown > 0 ? (
              <p className="text-xs text-muted-foreground">
                {t("quest:readiness.unknownSome", {
                  count: readiness.unknown,
                })}
              </p>
            ) : null}
          </>
        )
      }
    }
  })()
  return (
    <section
      aria-labelledby="quest-readiness-title"
      className={cn(
        "flex min-w-0 flex-col rounded-xl border",
        compact ? "gap-2 p-3" : "gap-3 p-4"
      )}
      data-testid="quest-readiness"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h3 className="font-semibold" id="quest-readiness-title">
          {t("quest:readiness.title")}
        </h3>
        <span className="text-xs text-muted-foreground">
          {t("quest:estimate.labelUncalibrated")}
        </span>
      </div>
      {body}
    </section>
  )
}

/**
 * One cell per battle, grouped under each tier's rarity icon and sized by its battle count; a
 * cleared battle's cell is filled. A tier's group scrolls to its battles (feedback round 2).
 */
function BattleStrip({
  tiers,
  onTier,
}: {
  tiers: QuestReadiness["tiers"]
  onTier?: (tier: Rarity) => void
}) {
  const { t, i18n } = useTranslation(["quest", "progression"])
  const number = numberFormat(i18n.language)
  return (
    <ul className="flex gap-1.5" data-testid="quest-readiness-tiers">
      {tiers.map((tier) => (
        <li
          className="min-w-0"
          data-tier={tier.tier}
          key={tier.tier}
          style={{ flex: `${tier.count} 1 0` }}
        >
          <Pressable
            aria-label={t(
              onTier
                ? "quest:readiness.tierLabel"
                : "quest:readiness.tierStatus",
              {
                tier: t(`progression:rarities.${tier.tier}`),
                cleared: number.format(tier.cleared),
                count: tier.count,
                total: number.format(tier.count),
              }
            )}
            className="flex w-full flex-col items-center justify-center gap-1 rounded-sm py-0.5 pointer-coarse:min-h-12"
            data-testid="quest-readiness-tier"
            disabled={!onTier}
            onClick={() => onTier?.(tier.tier)}
          >
            <EntityIcon size="icon-sm" alt="" src={rarityIcon(tier.tier)} />
            <span aria-hidden className="flex w-full gap-0.5">
              {Array.from({ length: tier.count }, (_, index) => (
                <span
                  className={cn(
                    "h-2 flex-1 rounded-xs",
                    index < tier.cleared ? "bg-(--primary)" : "bg-foreground/15"
                  )}
                  key={index}
                />
              ))}
            </span>
          </Pressable>
        </li>
      ))}
    </ul>
  )
}

/** "Points  6,400–8,300 / 8,800" over a bar: solid to the least, lighter to the most. */
function RangeMeter({
  icon,
  label,
  least,
  most,
  max,
  testId,
}: {
  icon: string
  label: string
  least: number
  most: number
  max: number
  testId: string
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  const share = (value: number) =>
    `${max > 0 ? Math.min(100, (100 * value) / max) : 0}%`
  const value =
    least === most
      ? number.format(most)
      : t("readiness.range", {
          least: number.format(least),
          most: number.format(most),
        })
  return (
    <li className="flex items-center gap-2" data-testid={testId}>
      <EntityIcon size="icon" alt="" src={icon} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span>{label}</span>
          <span className="tabular-nums">
            {value}{" "}
            <span className="text-muted-foreground">
              {t("readiness.ofMax", { max: number.format(max) })}
            </span>
          </span>
        </div>
        <div
          aria-hidden
          className="relative h-2 overflow-hidden rounded-full bg-foreground/10"
        >
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-(--primary)/30"
            style={{ width: share(most) }}
          />
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-(--primary)"
            style={{ width: share(least) }}
          />
        </div>
      </div>
    </li>
  )
}
