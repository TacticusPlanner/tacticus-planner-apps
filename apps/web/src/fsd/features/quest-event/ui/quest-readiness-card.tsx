import { useTranslation } from "react-i18next"
import { rarityIcon } from "@workspace/game-catalog"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"

import { EntityIcon } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import type { QuestReadiness } from "../model/quest-readiness"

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
 * clears at each tier's cap, per tier, and the points, crates and shards that adds up to. A rough
 * estimate, labelled so. Without a roster it asks for a sync; without enemy data it says so.
 */
export function QuestReadinessCard({
  view,
  compact,
}: {
  view: QuestReadinessView
  compact: boolean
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
        const { score } = readiness.projection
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
              {readiness.close > 0 ? (
                <span className="text-sm font-normal text-muted-foreground">
                  {" · "}
                  {t("quest:readiness.close", { count: readiness.close })}
                </span>
              ) : null}
            </p>
            <ul
              className="flex flex-wrap gap-1"
              data-testid="quest-readiness-tiers"
            >
              {readiness.tiers.map((tier) => (
                <li
                  className={cn(
                    "inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-xs tabular-nums",
                    tier.cleared === tier.count
                      ? "text-muted-foreground"
                      : "border-foreground/30 font-medium"
                  )}
                  data-tier={tier.tier}
                  key={tier.tier}
                >
                  <EntityIcon
                    size="icon-sm"
                    alt=""
                    src={rarityIcon(tier.tier)}
                  />
                  <span className="sr-only">
                    {t(`progression:rarities.${tier.tier}`)}
                  </span>
                  {t("quest:readiness.tier", {
                    cleared: number.format(tier.cleared),
                    count: number.format(tier.count),
                  })}
                </li>
              ))}
            </ul>
            <p
              className="text-sm tabular-nums"
              data-testid="quest-readiness-points"
            >
              {t("quest:readiness.points", {
                total: number.format(score.total),
                max: number.format(score.max),
              })}
              {crateCount === null
                ? null
                : ` · ${t("quest:readiness.crates", {
                    opened: number.format(score.cratesOpened),
                    count: number.format(crateCount),
                  })}`}
              {` · ${t("quest:readiness.shards", { shards: number.format(shards) })}`}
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
