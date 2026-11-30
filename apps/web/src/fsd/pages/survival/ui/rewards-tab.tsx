import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { Info } from "lucide-react"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"

import { EmptyState, EntityIcon, HintLines, HintTrigger } from "@/shared/ui"
import {
  RewardLadder,
  RewardPanel,
  RewardText,
  useEventRewardFormat,
} from "@/widgets/event-rewards"
import type { EventRewardFormat } from "@/widgets/event-rewards"

import {
  battlePoints,
  chestTotal,
  freeMilestoneReach,
  offerForPointSource,
  pointsSummary,
} from "../model/points-summary"
import type { BattlePoints, PointsSummary } from "../model/points-summary"
import { useSurvivalContext } from "../model/survival-context"
import type { SurvivalEvent, SurvivalOffer } from "../model/survival-event"
import { survivalTabHref } from "../model/survival-tabs"
import { useOfferPrice } from "../model/use-offer-price"

/**
 * Where points come from (plan option 13), at the top of Rewards: what a free player can earn, what
 * the Season Pass adds, and the event's most points, each with its sources.
 */
/** A paid point source's offer as a link to the Offers tab: "Play more bundle ×3 · $15.99 each". */
function OfferLink({ offer }: { offer: SurvivalOffer }) {
  const { t } = useTranslation("survival")
  const { event } = useSurvivalContext()
  const price = useOfferPrice()
  const name = t(`offers.kinds.${offer.kind}` as never, {
    defaultValue: offer.kind,
  })
  const times = offer.maxPurchases ?? 1
  return (
    <Link
      className="text-xs font-medium text-primary underline-offset-4 hover:underline"
      data-testid={`survival-points-offer-${offer.kind}`}
      to={survivalTabHref("offers", event.id)}
    >
      {times > 1
        ? t("rewards.points.offerTimes", {
            offer: name,
            count: times,
            price: price(offer.priceCents),
          })
        : t("rewards.points.offer", {
            offer: name,
            price: price(offer.priceCents),
          })}
    </Link>
  )
}

function PointsPanel({
  summary,
  freeReach,
  format,
  offers,
  battle,
}: {
  summary: PointsSummary
  freeReach: { reached: number; total: number }
  format: EventRewardFormat
  offers: readonly SurvivalOffer[]
  battle: BattlePoints
}) {
  const { t } = useTranslation(["survival", "progression"])
  const battleHint =
    battle.perBattle > 0 ? (
      <HintTrigger
        className="ml-1 align-middle text-muted-foreground"
        data-testid="survival-points-battle-hint"
        hint={
          <HintLines
            lines={[
              t("rewards.points.battleHint", {
                points: format.number(battle.perBattle),
              }),
              ...battle.medals.map((medal) =>
                t("rewards.points.battleMedal", {
                  medal: t(`medals.${medal.medal}` as never, {
                    defaultValue: medal.medal,
                  }),
                  wave: medal.wave,
                  points: format.number(medal.points),
                })
              ),
              ...battle.rarities.map((milestone) =>
                t("rewards.points.battleRarity", {
                  rarity: t(
                    `progression:rarities.${milestone.rarity}` as never,
                    { defaultValue: milestone.rarity }
                  ),
                  points: format.number(milestone.points),
                })
              ),
            ]}
          />
        }
        label={t("rewards.points.battleHintLabel")}
      >
        <Info aria-hidden="true" className="size-icon-sm" />
      </HintTrigger>
    ) : null
  const group = (
    key: "free" | "pass",
    title: string,
    rows: readonly {
      label: string
      value: number
      offer?: SurvivalOffer
      hint?: ReactNode
    }[]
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
            <span className="flex flex-col">
              <span>
                {row.label}
                {row.hint}
              </span>
              {row.offer ? <OfferLink offer={row.offer} /> : null}
            </span>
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
            hint: battleHint,
          },
        ])}
        {group("pass", t("rewards.points.withPass"), [
          {
            label: t("rewards.points.premiumMissions"),
            value: summary.pass.missions,
            offer: offerForPointSource(offers, "missions"),
          },
          {
            label: t("rewards.points.survivalPremium"),
            value: summary.pass.battles,
            offer: offerForPointSource(offers, "battles"),
            hint: battleHint,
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

/** A chest's cost to open: "[currency] 40", read out as "Costs 40 event currency". */
function ChestCost({
  cost,
  format,
}: {
  cost: { type: string; amount: number }
  format: EventRewardFormat
}) {
  const { t } = useTranslation("survival")
  return (
    <span
      aria-label={t("rewards.cost", { amount: format.number(cost.amount) })}
      className="inline-flex items-center gap-1 tabular-nums"
    >
      <EntityIcon alt="" size="icon" src={format.currencyIcon(cost.type)} />
      {format.number(cost.amount)}
    </span>
  )
}

/** The progress chests as rows under a "Cost to open · Rewards" header, and their total. */
function ChestList({
  chests,
  format,
}: {
  chests: SurvivalEvent["chests"]
  format: EventRewardFormat
}) {
  const { t } = useTranslation("survival")
  const total = chestTotal(chests)
  const row = "grid grid-cols-[minmax(7rem,auto)_1fr] items-center gap-x-3 py-2"
  return (
    <div className="flex flex-col">
      <div
        aria-hidden="true"
        className={cn(row, "pt-0 text-xs text-muted-foreground")}
      >
        <span>{t("rewards.costToOpen")}</span>
        <span>{t("rewards.chestRewards")}</span>
      </div>
      <ol className="flex flex-col divide-y border-t">
        {chests.map((chest) => (
          <li
            className={row}
            data-testid={`survival-chest-${chest.level}`}
            key={chest.level}
          >
            <span className="inline-flex items-center gap-1 text-sm font-medium">
              {t("rewards.chest", { level: chest.level })}
              <span aria-hidden="true">·</span>
              <ChestCost cost={chest.cost} format={format} />
            </span>
            <RewardText compact format={format} rewards={chest.rewards} />
          </li>
        ))}
      </ol>
      {total ? (
        <div
          className={cn(row, "border-t-2 font-semibold")}
          data-testid="survival-chests-total"
        >
          <span className="inline-flex items-center gap-1 text-sm">
            {t("rewards.chestsTotal")}
            <span aria-hidden="true">·</span>
            <ChestCost cost={total.cost} format={format} />
          </span>
          <RewardText compact format={format} rewards={total.rewards} />
        </div>
      ) : null}
    </div>
  )
}

/**
 * Rewards: where points come from (free, what each offer adds, total), the event milestones as tiles (those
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
      <PointsPanel
        format={format}
        freeReach={freeReach}
        battle={battlePoints(event.scoring)}
        offers={event.offers}
        summary={summary}
      />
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
        note={
          event.chests.length > 0 ? t("survival:rewards.chestsNote") : undefined
        }
        testId="survival-chests"
      >
        {event.chests.length === 0 ? (
          <EmptyState title={t("survival:rewards.noChests")} />
        ) : (
          <ChestList chests={event.chests} format={format} />
        )}
      </RewardPanel>
    </div>
  )
}
