import { useDeferredValue, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  heroReleaseChestIcon,
  heroReleaseCurrencyIcon,
  heroReleaseEventResourceIcon,
  leaderboardIcon,
} from "@workspace/game-catalog"
import type { Progression } from "@workspace/game-domain"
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

import { useHrePayoffProgress } from "@/features/hre-missions"
import type {
  HrePayoffActions,
  HrePayoffEventProgress,
} from "@/features/hre-missions"
import {
  HRE_PRESETS,
  HRE_RANK_PICKS,
  hrePayoff,
  hrePointsNeeded,
  hreStepProgression,
} from "@/entities/hre-mission"
import type {
  HreChain,
  HrePayoff,
  HrePayoffRules,
  HrePreset,
  HreRankPick,
  HreStep,
} from "@/entities/hre-mission"
import { useTaskText } from "@/widgets/event-rewards"
import { useAnalyticsActions } from "@/shared/analytics"
import { numberFormat } from "@/shared/lib"
import {
  CollapsibleSection,
  CompactProgression,
  EntityIcon,
  NumberStepper,
} from "@/shared/ui"
import {
  chainName,
  chainNextMission,
  nextCrate,
  parseWhole,
  payoffEndPoints,
} from "../../model/hre-payoff-view"

/** The last listed rank, which "Outside" names. */
const LAST_RANK = HRE_RANK_PICKS.findLast((rank) => rank !== null) ?? 0
const rankValue = (rank: HreRankPick) => (rank === null ? "outside" : `${rank}`)

/**
 * Dailies > HRE for a 1.45 event (mission chains): where the event ends for the featured hero at
 * the player's points, rank and spend (currency by source, crates, shards, the tier), the points
 * each tier needs, and on a running event the next crate and each chain's next mission with the
 * chain progress behind them. Desktop: the payoff and points per tier on the left, today and My
 * progress on the right.
 */
export function HrePayoffSection({
  rules,
  eventKey,
  status,
  startUtc,
  endUtc,
  nowMs,
  heroName,
  factionId,
  startRarity,
  isMobile,
}: {
  rules: HrePayoffRules
  eventKey: string
  status: "running" | "upcoming" | "past"
  startUtc: string
  endUtc: string
  nowMs: number
  heroName: string
  factionId: string | null
  startRarity: string | null
  isMobile: boolean
}) {
  const { t } = useTranslation("hre")
  const running = status === "running"
  const [progress, actions] = useHrePayoffProgress(eventKey)
  const { captureEvent } = useAnalyticsActions()
  const [progressOpen, setProgressOpen] = useState(false)
  // The projection follows the inputs a step behind, so a keystroke repaints its field first.
  const deferred = useDeferredValue(progress)
  const end = payoffEndPoints({
    points: deferred.event.points,
    target: deferred.event.target,
    status,
    startUtc,
    endUtc,
    nowMs,
  })
  const payoff = useMemo(
    () =>
      hrePayoff(
        rules,
        { points: end.points, rank: deferred.rank, preset: deferred.preset },
        startRarity
      ),
    [rules, end.points, deferred.rank, deferred.preset, startRarity]
  )
  const needed = useMemo(
    () =>
      hrePointsNeeded(
        rules,
        { rank: deferred.rank, preset: deferred.preset },
        startRarity
      ),
    [rules, deferred.rank, deferred.preset, startRarity]
  )
  const trackedActions: HrePayoffActions = {
    ...actions,
    setPreset: (preset) => {
      actions.setPreset(preset)
      captureEvent({ type: "hre_payoff_preset_chosen", preset })
    },
    setRank: (rank) => {
      actions.setRank(rank)
      captureEvent({ type: "hre_payoff_rank_chosen", rank })
    },
  }

  const payoffCard = (
    <PayoffCard
      actions={trackedActions}
      factionId={factionId}
      payoff={payoff}
      planned={
        status !== "upcoming" && progress.event.points === null
          ? progress.event.target
          : null
      }
      points={
        status === "upcoming" ? progress.event.target : progress.event.points
      }
      preset={progress.preset}
      projected={end.projected ? end.points : null}
      rank={progress.rank}
      running={running}
      upcoming={status === "upcoming"}
      totalCrates={rules.chests.length}
    />
  )
  const neededCard = (
    <PointsNeededCard needed={needed} reached={payoff.reached} />
  )
  const todayCard = running ? (
    <TodayCard
      chains={rules.chains}
      chests={rules.chests}
      factionId={factionId}
      heroName={heroName}
      preset={progress.preset}
      progress={progress.event}
    />
  ) : null
  const progressSection = running ? (
    <CollapsibleSection
      onOpenChange={setProgressOpen}
      open={progressOpen}
      testId="hre-payoff-progress"
      title={t("payoff.progress.title")}
      toggleTestId="hre-payoff-progress-toggle"
    >
      <ChainProgress
        actions={actions}
        chains={rules.chains}
        crateCount={rules.chests.length}
        onChainStepped={(chain) =>
          captureEvent({
            type: "hre_chain_progress_changed",
            chain: chain.id,
            premium: chain.premium,
          })
        }
        progress={progress.event}
      />
    </CollapsibleSection>
  ) : null

  const note = running ? null : (
    <p
      className="text-sm text-muted-foreground"
      data-testid={status === "past" ? "hre-past-note" : "hre-preview-note"}
    >
      {status === "past"
        ? t("status.payoffPastNote")
        : t("status.payoffPreviewNote")}
    </p>
  )

  return (
    <div className="space-y-5">
      {note}
      {isMobile ? (
        <div className="space-y-5" data-testid="hre-payoff-sections">
          {payoffCard}
          {todayCard}
          {neededCard}
          {progressSection}
        </div>
      ) : (
        <div
          className="grid grid-cols-2 items-start gap-6"
          data-testid="hre-payoff-sections"
        >
          <div className="space-y-5">
            {payoffCard}
            {neededCard}
          </div>
          <div className="space-y-5">
            {todayCard}
            {progressSection}
          </div>
        </div>
      )}
    </div>
  )
}

function PayoffCard({
  payoff,
  preset,
  rank,
  points,
  planned,
  projected,
  running,
  upcoming,
  totalCrates,
  factionId,
  actions,
}: {
  payoff: HrePayoff
  preset: HrePreset
  rank: HreRankPick
  points: number | null
  /** The points planned before the start, shown while no points earned are entered; else null. */
  planned: number | null
  /** The end-of-event points at the current pace, or null when not projected. */
  projected: number | null
  running: boolean
  /** Before the event starts the field holds the planned points, kept apart from points earned. */
  upcoming: boolean
  totalCrates: number
  factionId: string | null
  actions: HrePayoffActions
}) {
  const { t, i18n } = useTranslation("hre")
  const n = (value: number) => numberFormat(i18n.language).format(value)
  const currencyIcon = factionId
    ? heroReleaseCurrencyIcon(factionId)
    : undefined
  const paying = payoff.sources.filter((source) => source.currency > 0)
  return (
    <Card data-testid="hre-payoff">
      <CardHeader>
        <CardTitle>{t("payoff.title")}</CardTitle>
        <CardDescription>{t("payoff.description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="hre-payoff-preset">{t("payoff.preset")}</Label>
            <Select
              onValueChange={(value) => {
                const picked = HRE_PRESETS.find((item) => item === value)
                if (picked) actions.setPreset(picked)
              }}
              value={preset}
            >
              <SelectTrigger
                className="w-full"
                data-testid="hre-payoff-preset"
                id="hre-payoff-preset"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HRE_PRESETS.map((item) => (
                  <SelectItem key={item} value={item}>
                    {t(`payoff.presets.${item}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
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
                      ? t("payoff.ranks.outside", { rank: n(LAST_RANK) })
                      : t("payoff.ranks.top", { rank: n(item) })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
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
              {running ? t("payoff.pointsNow") : t("payoff.pointsEnd")}
            </Label>
            <Input
              data-testid="hre-payoff-points"
              id="hre-payoff-points"
              inputMode="numeric"
              min={0}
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
        <p
          className="text-sm text-muted-foreground"
          data-testid="hre-payoff-preset-hint"
        >
          {t(`payoff.presetHints.${preset}`)}
        </p>
        {planned === null ? null : (
          <p
            className="text-sm text-muted-foreground"
            data-testid="hre-payoff-planned"
          >
            {t("payoff.planned", { points: n(planned) })}
          </p>
        )}
        {projected === null ? null : (
          <p
            className="text-sm text-muted-foreground"
            data-testid="hre-payoff-projected"
          >
            {t("payoff.projected", { points: n(projected) })}
          </p>
        )}
        <dl className="space-y-2 text-sm">
          <Row
            icon={currencyIcon}
            label={t("payoff.currency")}
            testId="hre-payoff-currency"
          >
            <ul className="space-y-0.5">
              {paying.map((source) => (
                <li
                  className="flex justify-between gap-3"
                  data-testid={`hre-payoff-source-${source.id}`}
                  key={source.id}
                >
                  <span>{t(`payoff.sources.${source.id}`)}</span>
                  <span className="tabular-nums">{n(source.currency)}</span>
                </li>
              ))}
              <li className="flex justify-between gap-3 border-t pt-0.5 font-semibold">
                <span>{t("payoff.total")}</span>
                <span className="tabular-nums">{n(payoff.currency)}</span>
              </li>
            </ul>
          </Row>
          <Row
            icon={heroReleaseChestIcon(factionId ?? undefined)}
            label={t("payoff.crates")}
            testId="hre-payoff-crates"
          >
            {t("payoff.cratesValue", {
              crates: n(payoff.crates),
              total: n(totalCrates),
              spent: n(payoff.spent),
            })}
          </Row>
          <Row
            icon={heroReleaseEventResourceIcon("shards")}
            label={t("payoff.shards")}
            testId="hre-payoff-shards"
          >
            {t("payoff.shardsValue", {
              crates: n(payoff.crateShards),
              chests: n(payoff.chestShards),
              total: n(payoff.shards),
            })}
          </Row>
          <Row label={t("payoff.reaches")} testId="hre-payoff-reached">
            <span className="font-semibold">
              {payoff.reached ? (
                <StepLabel step={payoff.reached} />
              ) : (
                t("payoff.notUnlocked")
              )}
            </span>
            {payoff.next ? (
              <span className="block text-muted-foreground">
                {t("payoff.next", {
                  shards: n(payoff.next.shards),
                  step: t(`pace.steps.${payoff.next.step.id}`),
                })}
              </span>
            ) : null}
          </Row>
        </dl>
        <p className="text-xs text-muted-foreground">
          {preset === "free"
            ? t("payoff.assumes")
            : `${t("payoff.assumes")} ${t("payoff.assumesPaid")}`}
        </p>
      </CardContent>
    </Card>
  )
}

function PointsNeededCard({
  needed,
  reached,
}: {
  needed: readonly { step: HreStep; points: number | null }[]
  reached: HreStep | null
}) {
  const { t, i18n } = useTranslation("hre")
  const n = (value: number) => numberFormat(i18n.language).format(value)
  return (
    <Card data-testid="hre-payoff-needed">
      <CardHeader>
        <CardTitle>{t("payoff.needed.title")}</CardTitle>
        <CardDescription>{t("payoff.needed.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {needed.map(({ step, points }) => (
            <li
              className="flex items-center justify-between gap-3 py-1.5"
              data-current={step.id === reached?.id ? "true" : undefined}
              data-testid={`hre-payoff-needed-${step.id}`}
              key={step.id}
            >
              <span
                className={
                  step.id === reached?.id ? "font-semibold" : undefined
                }
              >
                <StepLabel step={step} />
              </span>
              <span
                className={
                  points === null
                    ? "shrink-0 whitespace-nowrap text-muted-foreground"
                    : "shrink-0 font-medium whitespace-nowrap tabular-nums"
                }
              >
                {points === null
                  ? t("payoff.needed.unreachable")
                  : points === 0
                    ? t("payoff.needed.none")
                    : t("payoff.needed.points", { points: n(points) })}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function TodayCard({
  chains,
  chests,
  progress,
  preset,
  heroName,
  factionId,
}: {
  chains: readonly HreChain[]
  chests: HrePayoffRules["chests"]
  progress: HrePayoffEventProgress
  preset: HrePreset
  heroName: string
  factionId: string | null
}) {
  const { t, i18n } = useTranslation("hre")
  const n = (value: number) => numberFormat(i18n.language).format(value)
  const text = useTaskText()
  const crate = nextCrate(chests, progress.crates, progress.currency)
  const taskText = (task: HreChain["missions"][number]["tasks"][number]) =>
    text
      .task({
        taskId: task.name,
        target: task.target,
        parameters: task.parameters,
      })
      .replaceAll("{[HERO_NAME]}", heroName)
  return (
    <Card data-testid="hre-payoff-today">
      <CardHeader>
        <CardTitle>{t("payoff.today.title")}</CardTitle>
        <CardDescription>{t("payoff.today.description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div data-testid="hre-payoff-next-crate">
          <div className="flex items-center gap-1.5 font-medium">
            <EntityIcon
              alt=""
              className="shrink-0"
              size="icon"
              src={heroReleaseChestIcon(factionId ?? undefined)}
            />
            {t("payoff.today.crate")}
          </div>
          {crate ? (
            <p>
              {t("payoff.today.crateValue", {
                number: n(crate.number),
                cost: n(crate.cost),
                shards: n(crate.shards),
              })}{" "}
              {crate.missing === null
                ? null
                : crate.missing === 0
                  ? t("payoff.today.crateReady")
                  : t("payoff.today.crateMissing", {
                      currency: n(crate.missing),
                    })}
            </p>
          ) : (
            <p>{t("payoff.today.allCrates")}</p>
          )}
        </div>
        <ul className="space-y-2">
          {chains.map((chain) => {
            const done = progress.chains[chain.id] ?? 0
            const next = chainNextMission(chain, done)
            const locked =
              chain.premium &&
              (preset === "free" || (preset === "light" && chain.week === 2))
            return (
              <li data-testid={`hre-payoff-chain-${chain.id}`} key={chain.id}>
                <div className="flex justify-between gap-3 font-medium">
                  <span>{chainName(t, chain.id)}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {t("payoff.today.chainDone", {
                      done: n(Math.min(done, chain.missions.length)),
                      total: n(chain.missions.length),
                    })}
                  </span>
                </div>
                {next ? (
                  <div className="text-muted-foreground">
                    {next.mission.tasks.map((task, index) => (
                      <span className="block" key={index}>
                        {taskText(task)}
                      </span>
                    ))}
                    <span className="block">
                      {t("payoff.today.missionPays", {
                        currency: n(next.mission.currency),
                      })}
                      {locked ? ` ${t("payoff.today.needsPass")}` : ""}
                    </span>
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    {t("payoff.today.chainComplete")}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}

function ChainProgress({
  chains,
  crateCount,
  progress,
  actions,
  onChainStepped,
}: {
  chains: readonly HreChain[]
  crateCount: number
  progress: HrePayoffEventProgress
  actions: HrePayoffActions
  onChainStepped: (chain: HreChain) => void
}) {
  const { t } = useTranslation("hre")
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {t("payoff.progress.description")}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {chains.map((chain) => (
          <div className="space-y-1" key={chain.id}>
            <Label>{chainName(t, chain.id)}</Label>
            <NumberStepper
              data-testid={`hre-payoff-progress-${chain.id}`}
              labels={{
                value: chainName(t, chain.id),
                decrease: t("payoff.progress.decrease"),
                increase: t("payoff.progress.increase"),
              }}
              max={chain.missions.length}
              min={0}
              onChange={(done) => {
                actions.setChainDone(chain.id, done ?? 0)
                onChainStepped(chain)
              }}
              value={Math.min(
                progress.chains[chain.id] ?? 0,
                chain.missions.length
              )}
            />
          </div>
        ))}
        <div className="space-y-1">
          <Label>{t("payoff.progress.crates")}</Label>
          <NumberStepper
            data-testid="hre-payoff-progress-crates"
            labels={{
              value: t("payoff.progress.crates"),
              decrease: t("payoff.progress.decrease"),
              increase: t("payoff.progress.increase"),
            }}
            max={crateCount}
            min={0}
            onChange={(crates) => actions.setCrates(crates ?? 0)}
            value={Math.min(progress.crates, crateCount)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hre-payoff-progress-currency">
            {t("payoff.progress.currency")}
          </Label>
          <Input
            data-testid="hre-payoff-progress-currency"
            id="hre-payoff-progress-currency"
            inputMode="numeric"
            min={0}
            onChange={(event) =>
              actions.setCurrency(parseWhole(event.target.value))
            }
            placeholder={t("payoff.progress.optional")}
            type="number"
            value={progress.currency ?? ""}
          />
        </div>
      </div>
    </div>
  )
}

function StepLabel({ step }: { step: HreStep }) {
  const { t } = useTranslation("hre")
  const progression = hreStepProgression(step.id)
  const name = t(`pace.steps.${step.id}`)
  if (!progression) return <>{name}</>
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="inline-flex">
        <CompactProgression value={progression as Progression} />
      </span>
      {name}
    </span>
  )
}

function Row({
  label,
  icon,
  testId,
  children,
}: {
  label: string
  icon?: string
  testId: string
  children: ReactNode
}) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[7rem_1fr]" data-testid={testId}>
      <dt className="flex items-center gap-1.5 text-muted-foreground">
        {icon ? (
          <EntityIcon alt="" className="shrink-0" size="icon" src={icon} />
        ) : null}
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  )
}
