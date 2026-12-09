import { useTranslation } from "react-i18next"
import { InfoIcon } from "lucide-react"
import { rarityIcon } from "@workspace/game-catalog"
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
        const range = (low: number, high: number) =>
          low === high
            ? number.format(high)
            : t("quest:readiness.range", {
                least: number.format(low),
                most: number.format(high),
              })
        return (
          <>
            <p
              className="text-lg font-semibold tabular-nums"
              data-testid="quest-readiness-cleared"
            >
              {t("quest:readiness.cleared", {
                cleared: number.format(readiness.cleared),
                total: number.format(readiness.total),
              })}
            </p>
            <ul
              className="flex flex-wrap gap-1"
              data-testid="quest-readiness-tiers"
            >
              {readiness.tiers.map((tier) => (
                <li data-tier={tier.tier} key={tier.tier}>
                  <Pressable
                    aria-label={t("quest:readiness.tierLabel", {
                      tier: t(`progression:rarities.${tier.tier}`),
                      cleared: tier.cleared,
                      count: tier.count,
                    })}
                    className={cn(
                      "inline-flex min-h-7 items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-xs tabular-nums hover:bg-muted",
                      tier.cleared === tier.count
                        ? "text-muted-foreground"
                        : "border-foreground/30 font-medium"
                    )}
                    data-testid="quest-readiness-tier"
                    disabled={!onTier}
                    onClick={() => onTier?.(tier.tier)}
                  >
                    <EntityIcon
                      size="icon-sm"
                      alt=""
                      src={rarityIcon(tier.tier)}
                    />
                    {t("quest:readiness.tier", {
                      cleared: number.format(tier.cleared),
                      count: number.format(tier.count),
                    })}
                  </Pressable>
                </li>
              ))}
            </ul>
            <p
              className="flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums"
              data-testid="quest-readiness-points"
            >
              <span>
                {t("quest:readiness.points", {
                  range: range(least.total, most.total),
                  max: number.format(most.max),
                })}
              </span>
              {crateCount === null ? null : (
                <>
                  <span aria-hidden>·</span>
                  <span data-testid="quest-readiness-crates">
                    {t("quest:readiness.crates", {
                      range: range(least.cratesOpened, most.cratesOpened),
                      count: number.format(crateCount),
                    })}
                  </span>
                </>
              )}
              <span aria-hidden>·</span>
              {heroId ? (
                <HeroShards heroId={heroId} shards={shards} />
              ) : (
                <span>
                  {t("quest:readiness.shards", {
                    shards: number.format(shards),
                  })}
                </span>
              )}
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
            </p>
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
