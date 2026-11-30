import { useTranslation } from "react-i18next"
import { rarityIcon } from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { EmptyState, EntityIcon } from "@/shared/ui"
import {
  RewardLadder,
  RewardPanel,
  RewardText,
  useEventRewardFormat,
} from "@/widgets/event-rewards"
import type { EventRewardFormat } from "@/widgets/event-rewards"

import { freeMilestoneReach, pointsSummary } from "../model/points-summary"
import type { PointsSummary } from "../model/points-summary"
import { useSurvivalContext } from "../model/survival-context"

/**
 * Where points come from (plan option 13), at the top of Rewards: what a free player can earn, what
 * the Season Pass adds, and the event's most points, each with its sources.
 */
function PointsPanel({
  summary,
  freeReach,
  format,
}: {
  summary: PointsSummary
  freeReach: { reached: number; total: number }
  format: EventRewardFormat
}) {
  const { t } = useTranslation("survival")
  const group = (
    key: "free" | "pass",
    title: string,
    rows: readonly { label: string; value: number }[]
  ) => (
    <section
      aria-label={title}
      className="flex flex-col gap-1 rounded-md border p-3"
      data-testid={`survival-points-${key}`}
    >
      <h4 className="flex items-baseline justify-between gap-3 text-sm font-semibold">
        {title}
        <span className="tabular-nums">
          {key === "pass" ? "+" : ""}
          {format.number(summary[key].total)}
        </span>
      </h4>
      <ul className="flex flex-col gap-0.5 text-sm text-muted-foreground">
        {rows.map((row) => (
          <li className="flex justify-between gap-3" key={row.label}>
            <span>{row.label}</span>
            <span className="tabular-nums">{format.number(row.value)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
  return (
    <RewardPanel
      label={t("rewards.points.summary")}
      note={
        freeReach.total > 0
          ? t("rewards.points.freeReach", {
              count: freeReach.reached,
              total: freeReach.total,
            })
          : undefined
      }
      testId="survival-points"
    >
      <p className="text-sm text-muted-foreground">
        {t("rewards.points.lead")}
      </p>
      <div className="grid gap-2 md:grid-cols-2">
        {group("free", t("rewards.points.free"), [
          {
            label: t("rewards.points.freeMissions"),
            value: summary.free.missions,
          },
          {
            label: t("rewards.points.survivalFree"),
            value: summary.free.battles,
          },
        ])}
        {group("pass", t("rewards.points.withPass"), [
          {
            label: t("rewards.points.premiumMissions"),
            value: summary.pass.missions,
          },
          {
            label: t("rewards.points.survivalPremium"),
            value: summary.pass.battles,
          },
        ])}
      </div>
      <p className="flex justify-between gap-3 text-sm font-semibold">
        <span>{t("rewards.points.max")}</span>
        <span className="tabular-nums">{format.number(summary.max)}</span>
      </p>
    </RewardPanel>
  )
}

/**
 * Rewards: where points come from (free, Season Pass, total), the event milestones as tiles (those
 * free points can't reach marked), the progress chests as rows (cost, then rewards), and the featured
 * hero's rarity rewards.
 */
export function RewardsTab() {
  const { t } = useTranslation(["survival", "progression"])
  const { event } = useSurvivalContext()
  const isMobile = useIsMobile()
  const format = useEventRewardFormat()
  const summary = pointsSummary(event.points)
  const freeReach = freeMilestoneReach(event.milestones, summary.free.total)
  return (
    <div className="flex flex-col gap-4">
      <PointsPanel format={format} freeReach={freeReach} summary={summary} />
      <RewardLadder
        empty={t("survival:rewards.none")}
        format={format}
        label={t("survival:rewards.milestones")}
        phone={isMobile}
        reach={
          freeReach.reached < freeReach.total
            ? {
                points: summary.free.total,
                tag: t("survival:rewards.points.passOnly"),
              }
            : undefined
        }
        testId="survival-milestones"
        tiers={event.milestones}
      />
      <RewardPanel
        count={event.chests.length}
        label={t("survival:rewards.chests")}
        testId="survival-chests"
      >
        {event.chests.length === 0 ? (
          <EmptyState title={t("survival:rewards.noChests")} />
        ) : (
          <ol className="flex flex-col divide-y">
            {event.chests.map((chest) => (
              <li
                className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
                data-testid={`survival-chest-${chest.level}`}
                key={chest.level}
              >
                <span className="inline-flex min-w-28 items-center gap-1 text-sm font-medium tabular-nums">
                  {t("survival:rewards.chest", { level: chest.level })}
                  <span aria-hidden="true">·</span>
                  <EntityIcon
                    alt=""
                    size="icon"
                    src={format.currencyIcon(chest.cost.type)}
                  />
                  <span
                    aria-label={t("survival:rewards.cost", {
                      amount: format.number(chest.cost.amount),
                    })}
                  >
                    {format.number(chest.cost.amount)}
                  </span>
                </span>
                <RewardText compact format={format} rewards={chest.rewards} />
              </li>
            ))}
          </ol>
        )}
      </RewardPanel>
      {event.scoring.rarityMilestones.length > 0 ? (
        <RewardPanel
          label={t("survival:rewards.rarityMilestones")}
          testId="survival-rarity-milestones"
        >
          <ul className="flex flex-col gap-1.5">
            {event.scoring.rarityMilestones.map((milestone) => (
              <li
                className="flex flex-wrap items-center gap-x-3 gap-y-1"
                key={milestone.rarity}
              >
                <span className="inline-flex min-w-28 items-center gap-1 text-sm font-medium">
                  <EntityIcon
                    alt=""
                    size="icon"
                    src={rarityIcon(milestone.rarity as Rarity)}
                  />
                  {t(`progression:rarities.${milestone.rarity}` as never, {
                    defaultValue: milestone.rarity,
                  })}
                </span>
                <RewardText
                  compact
                  format={format}
                  rewards={milestone.rewards}
                />
              </li>
            ))}
          </ul>
        </RewardPanel>
      ) : null}
    </div>
  )
}
