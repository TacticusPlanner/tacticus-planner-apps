import { useId } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { Plus } from "lucide-react"
import {
  heroReleaseChestIcon,
  heroReleaseCurrencyIcon,
  heroReleaseEventResourceIcon,
  leaderboardIcon,
} from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"

import type { HrePayoffActions } from "@/features/hre-missions"
import { useCreateGoalLauncher } from "@/entities/goal"
import { HRE_PRESETS, HRE_RANK_PICKS } from "@/entities/hre-mission"
import type {
  HrePayoff,
  HrePreset,
  HreRankPick,
  HreStep,
} from "@/entities/hre-mission"
import { useAnalyticsActions } from "@/shared/analytics"
import {
  DAY_MS,
  formatRelativeTime,
  readyData,
  useNumberFormat,
} from "@/shared/lib"
import { usePlayerChunk } from "@/shared/local-data"
import { EntityIcon, HowToRead } from "@/shared/ui"

import { heroGoalPrefill, heroStanding } from "../../model/hre-hero-goal"
import { parseWhole } from "../../model/hre-payoff-view"
import type { TargetPlan, payoffEndPoints } from "../../model/hre-payoff-view"
import { PayoffRow, StepLabel } from "./payoff-parts"

/** The last listed rank, which "Outside" names. */
const LAST_RANK = HRE_RANK_PICKS.findLast((rank) => rank !== null) ?? 0
const rankValue = (rank: HreRankPick) => (rank === null ? "outside" : `${rank}`)

/**
 * Where the event ends for the featured hero. The answer comes first (the tier, the shards still
 * missing, what closes a small gap, the target), then the spend, rank and points it depends on, then
 * the currency, crates and shards behind it with the currency's sources folded.
 */
export function PayoffCard({
  payoff,
  ohSoClose,
  target,
  end,
  preset,
  presetCost,
  offersPath,
  rank,
  points,
  pointsAt,
  planned,
  plannedTier,
  onlyFinished,
  status,
  nowMs,
  totalCrates,
  factionId,
  heroId,
  actions,
  onPointsCommitted,
  onOffersOpened,
}: {
  payoff: HrePayoff
  /** The blackstone Oh So Close asks for the missing shards, or null when it doesn't cover them. */
  ohSoClose: number | null
  /** The target tier and what it still takes; null without one. */
  target: { step: HreStep; plan: TargetPlan } | null
  /** The end-of-event points behind the payoff and where they come from. */
  end: ReturnType<typeof payoffEndPoints>
  preset: HrePreset
  /** What the preset costs in US cents, or null when unknown (or free). */
  presetCost: number | null
  /** The event's offers in the Library, or null when it has none there. */
  offersPath: string | null
  rank: HreRankPick
  points: number | null
  pointsAt: number | null
  /** The points planned before the start, shown while no points earned are entered; else null. */
  planned: number | null
  /** The tier the plan aims for, or aimed for once the event is over; null without one. */
  plannedTier: HreStep | null
  /** True when only the missions marked done count (the event's last days). */
  onlyFinished: boolean
  status: "running" | "upcoming" | "past"
  nowMs: number
  totalCrates: number
  factionId: string | null
  heroId: string | null
  actions: HrePayoffActions
  onPointsCommitted: () => void
  onOffersOpened: () => void
}) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  const usd = useNumberFormat({ style: "currency", currency: "USD" })
  const presetLabelId = useId()
  const currencyIcon = factionId
    ? heroReleaseCurrencyIcon(factionId)
    : undefined
  // Before the event starts the field holds the planned points, kept apart from points earned.
  const upcoming = status === "upcoming"

  return (
    <Card data-testid="hre-payoff">
      <CardHeader>
        <CardTitle>{t("payoff.title")}</CardTitle>
        <CardDescription>{t("payoff.description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1" data-testid="hre-payoff-reached">
          <p className="text-lg font-semibold">
            {payoff.reached ? (
              <StepLabel step={payoff.reached} />
            ) : (
              t("payoff.notUnlocked")
            )}
          </p>
          {payoff.next ? (
            <p className="text-sm text-muted-foreground">
              {t("payoff.next", {
                shards: numbers.format(payoff.next.shards),
                step: t(`pace.steps.${payoff.next.step.id}`),
              })}
              {ohSoClose === null ? null : (
                <span data-testid="hre-payoff-oh-so-close">
                  {" "}
                  {t("payoff.ohSoClose", {
                    blackstone: numbers.format(ohSoClose),
                  })}
                </span>
              )}
            </p>
          ) : null}
          {target ? <TargetLine {...target} /> : null}
          {status === "past" && heroId ? (
            <CreateHeroGoal heroId={heroId} payoff={payoff} />
          ) : null}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Label id={presetLabelId}>{t("payoff.preset")}</Label>
            <ToggleGroup
              aria-labelledby={presetLabelId}
              data-testid="hre-payoff-preset"
              onValueChange={(value) => {
                const picked = HRE_PRESETS.find((item) => item === value)
                if (picked) actions.setPreset(picked)
              }}
              type="single"
              value={preset}
              variant="outline"
            >
              {HRE_PRESETS.map((item) => (
                <ToggleGroupItem key={item} value={item}>
                  {t(`payoff.presets.${item}`)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {offersPath ? (
              <Button asChild className="px-0" variant="link">
                <Link onClick={onOffersOpened} to={offersPath}>
                  {t("payoff.offersLink")}
                </Link>
              </Button>
            ) : null}
          </div>
          <p
            className="text-sm text-muted-foreground"
            data-testid="hre-payoff-preset-hint"
          >
            {preset === "free" || presetCost === null
              ? t(`payoff.presetHints.${preset}`)
              : t(`payoff.presetPrices.${preset}`, {
                  price: usd.format(presetCost / 100),
                })}
          </p>
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-2 items-end gap-3">
            <div className="min-w-0 space-y-1">
              <Label
                className="flex items-center gap-1.5"
                htmlFor="hre-payoff-rank"
              >
                <EntityIcon
                  alt=""
                  className="shrink-0"
                  size="icon"
                  src={leaderboardIcon()}
                />
                {t("payoff.rank")}
              </Label>
              <Select
                onValueChange={(value) => {
                  const picked = HRE_RANK_PICKS.find(
                    (item) => rankValue(item) === value
                  )
                  if (picked !== undefined) actions.setRank(picked)
                }}
                value={rankValue(rank)}
              >
                <SelectTrigger
                  className="w-full"
                  data-testid="hre-payoff-rank"
                  id="hre-payoff-rank"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HRE_RANK_PICKS.map((item) => (
                    <SelectItem key={rankValue(item)} value={rankValue(item)}>
                      {item === null
                        ? t("payoff.ranks.outside", {
                            rank: numbers.format(LAST_RANK),
                          })
                        : t("payoff.ranks.top", { rank: numbers.format(item) })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1">
              <Label
                className="flex items-center gap-1.5"
                htmlFor="hre-payoff-points"
              >
                <EntityIcon
                  alt=""
                  className="shrink-0"
                  size="icon"
                  src={heroReleaseEventResourceIcon("points")}
                />
                {status === "running"
                  ? t("payoff.pointsNow")
                  : t("payoff.pointsEnd")}
              </Label>
              <Input
                data-testid="hre-payoff-points"
                id="hre-payoff-points"
                inputMode="numeric"
                min={0}
                onBlur={onPointsCommitted}
                onChange={(event) => {
                  const value = parseWhole(event.target.value)
                  if (upcoming) actions.setTarget(value)
                  else actions.setPoints(value)
                }}
                placeholder="0"
                type="number"
                value={points ?? ""}
              />
            </div>
          </div>
          <PointsNote
            end={end}
            nowMs={nowMs}
            planned={planned}
            pointsAt={status === "running" ? pointsAt : null}
            target={plannedTier}
          />
        </div>

        <dl className="space-y-2 text-sm">
          <PayoffRow
            icon={currencyIcon}
            label={t("payoff.currency")}
            testId="hre-payoff-currency"
          >
            <details data-testid="hre-payoff-currency-details">
              {/* The tap area grows on touch without changing the line's height. */}
              <summary className="relative cursor-pointer font-medium tabular-nums pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-3">
                {numbers.format(payoff.currency)}
              </summary>
              <ul className="mt-1 space-y-0.5">
                {payoff.sources
                  .filter((source) => source.currency > 0)
                  .map((source) => (
                    <li
                      className="flex justify-between gap-3"
                      data-testid={`hre-payoff-source-${source.id}`}
                      key={source.id}
                    >
                      <span>{t(`payoff.sources.${source.id}`)}</span>
                      <span className="tabular-nums">
                        {numbers.format(source.currency)}
                      </span>
                    </li>
                  ))}
              </ul>
            </details>
          </PayoffRow>
          <PayoffRow
            icon={heroReleaseChestIcon(factionId ?? undefined)}
            label={t("payoff.crates")}
            testId="hre-payoff-crates"
          >
            {t("payoff.cratesValue", {
              crates: numbers.format(payoff.crates),
              total: numbers.format(totalCrates),
              spent: numbers.format(payoff.spent),
            })}
          </PayoffRow>
          <PayoffRow
            icon={heroReleaseEventResourceIcon("shards")}
            label={t("payoff.shards")}
            testId="hre-payoff-shards"
          >
            {t("payoff.shardsValue", {
              crates: numbers.format(payoff.crateShards),
              chests: numbers.format(payoff.chestShards),
              total: numbers.format(payoff.shards),
            })}
          </PayoffRow>
        </dl>
        {onlyFinished ? (
          <p
            className="text-sm text-muted-foreground"
            data-testid="hre-payoff-only-finished"
          >
            {t("payoff.onlyFinished")}
          </p>
        ) : null}
        <HowToRead
          data-testid="hre-payoff-assumptions"
          summary={t("payoff.howTitle")}
        >
          <ul className="list-disc space-y-1 pl-4">
            <li>{t("payoff.assumes")}</li>
            <li>{t("payoff.assumesPace")}</li>
            {preset === "free" ? null : <li>{t("payoff.assumesPaid")}</li>}
          </ul>
        </HowToRead>
      </CardContent>
    </Card>
  )
}

/** The target tier in one line: the points a day it still takes, or why it takes none. */
function TargetLine({ step, plan }: { step: HreStep; plan: TargetPlan }) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  return (
    <p className="text-sm" data-testid="hre-payoff-target">
      {t("payoff.target.line", {
        step: t(`pace.steps.${step.id}`),
        need:
          plan.kind === "perDay"
            ? t("payoff.target.perDayShort", {
                points: numbers.format(plan.perDay),
              })
            : t(`payoff.target.${plan.kind}`),
      })}
    </p>
  )
}

/** Where the payoff's points come from: the plan, the target's need, or the pace when they were
 *  entered (and how long ago that was). */
function PointsNote({
  end,
  planned,
  target,
  pointsAt,
  nowMs,
}: {
  end: ReturnType<typeof payoffEndPoints>
  planned: number | null
  target: HreStep | null
  pointsAt: number | null
  nowMs: number
}) {
  const { t, i18n } = useTranslation("hre")
  const numbers = useNumberFormat()
  // "Entered 5 days ago" matters once the points are at least a day old.
  const age =
    pointsAt !== null && nowMs - pointsAt >= DAY_MS
      ? formatRelativeTime(pointsAt, i18n.language)
      : null
  const text =
    end.basis === "pace"
      ? t("payoff.projected", { points: numbers.format(end.points) })
      : end.basis === "early"
        ? t("payoff.early", { points: numbers.format(end.points) })
        : end.basis === "target" && target
          ? t("payoff.fromTarget", {
              points: numbers.format(end.points),
              step: t(`pace.steps.${target.id}`),
            })
          : end.basis === "plan" && planned !== null
            ? t("payoff.planned", { points: numbers.format(planned) })
            : null
  if (text === null && age === null) return null
  return (
    <p
      className="text-sm text-muted-foreground"
      data-basis={end.basis}
      data-testid="hre-payoff-points-note"
    >
      {text}
      {age === null ? null : ` ${t("payoff.enteredAt", { when: age })}`}
    </p>
  )
}

/** After the event: plan the hero's next step, from the synced roster, else from the tier the event
 *  reached. */
function CreateHeroGoal({
  heroId,
  payoff,
}: {
  heroId: string
  payoff: HrePayoff
}) {
  const { t } = useTranslation("hre")
  const launchCreateGoal = useCreateGoalLauncher()
  const { captureEvent } = useAnalyticsActions()
  const roster = usePlayerChunk("characters")
  const prefill = heroGoalPrefill(
    heroId as UnitId,
    heroStanding(heroId, readyData(roster) ?? null, payoff)
  )
  return (
    <Button
      className="mt-1"
      data-testid="hre-payoff-create-goal"
      onClick={() => {
        captureEvent({
          type: "hre_goal_opened",
          goalType: "goalType" in prefill ? prefill.goalType : null,
        })
        launchCreateGoal(prefill)
      }}
      size="sm"
      variant="outline"
    >
      <Plus aria-hidden="true" />
      {t("payoff.createGoal")}
    </Button>
  )
}
