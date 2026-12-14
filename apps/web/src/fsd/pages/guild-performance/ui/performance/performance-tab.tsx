import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@workspace/ui/components/button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import {
  displayName,
  fmtCompact,
  fmtDecimal,
  fmtPct,
  fmtSignedPct,
  guildRaidPerformanceQueries,
  hasHitDetail,
  StatusChip,
} from "@/entities/guild-raid/performance"
import type { GuildRaidSummary } from "@/entities/guild-raid/performance"
import { EncounterIcon, useRaidBossDisplay } from "@/entities/raid-boss"
import {
  CaptureButton,
  EmptyState,
  SegmentedControl,
  TruncatedText,
} from "@/shared/ui"

import { useHighlightMe } from "../../model/highlight-me"
import { usePerformanceContext } from "../../model/performance-context"
import { changedFilterCount } from "../../model/performance-filters"
import type { ChartKind, PlayerChart } from "../../model/performance-view"
import {
  CHARTS,
  playerCharts,
  playerDetail,
} from "../../model/performance-view"
import {
  EmptyFilter,
  LoadFailure,
  PerformanceSkeleton,
} from "../performance-states"
import { BarList } from "./bar-list"
import type { BarTick, BarRow } from "./bar-list"
import { Breakdown } from "./breakdown"
import type { BreakdownState } from "./breakdown"
import { ChartInfo, PiInfo } from "./explanations"
import { MemberView, PlayerView } from "./player-view"
import { useOpenPlayer } from "./use-open-player"
import {
  chartTicks,
  divergingScale,
  divergingTicks,
} from "../../model/chart-ticks"

/**
 * Performance (spec: guild-performance-performance): who hits above or below the guild average, on which
 * bosses. Whole guild compares every player (or opens one); below it the caller sees their own PI.
 */
export function PerformanceTab() {
  const {
    summary: guildSummary,
    view,
    setView,
    flags,
    base,
    seasonDetail,
  } = usePerformanceContext()
  // Exclusions are Performance's own: the layout's summary never carries them, so a set `px` reads again.
  const excluded = flags.seesOthers ? view.excluded : []
  const excludedQuery = useQuery({
    ...guildRaidPerformanceQueries.summary(
      guildSummary.season,
      view.filter,
      excluded
    ),
    enabled: excluded.length > 0,
  })
  const summary = excluded.length > 0 ? excludedQuery.data : guildSummary
  const rows = summary?.players ?? []
  const selected =
    flags.seesOthers && view.player
      ? (rows.find((row) => row.player.playerId === view.player) ?? null)
      : null
  // A `pp` naming nobody in the (filtered, excluded) summary is dropped.
  const dropsPlayer =
    summary !== undefined && view.player !== null && selected === null
  useEffect(() => {
    if (dropsPlayer) setView({ player: null })
  }, [dropsPlayer, setView])

  // Kept here, above Whole guild, so opening a player and coming back keeps the breakdown as it was:
  // its mode and Show all, so the scroll restored on Back lands on the same row.
  const [breakdown, setBreakdown] = useState<BreakdownState>({
    mode: "efficiency",
    all: false,
  })
  const ownView = !flags.seesOthers && flags.seesOwnHits
  const hitsQuery = useQuery({
    ...guildRaidPerformanceQueries.hits(
      guildSummary.season,
      view.filter,
      excluded
    ),
    // A summarised season keeps no hits: the strip shows the detail-isn't-kept note instead.
    enabled:
      flags.seesOwnHits &&
      (selected !== null || ownView) &&
      hasHitDetail(seasonDetail),
  })
  const hits = hitsQuery.data?.hits ?? []

  if (flags.isUnconfirmed) return <GuildAverages summary={guildSummary} />
  if (excludedQuery.isError) {
    return (
      <LoadFailure
        retry={() => void excludedQuery.refetch()}
        season={guildSummary.season}
      />
    )
  }
  if (!summary) return <PerformanceSkeleton />
  // Clears what can empty the page: the filters and the exclusions.
  const reset = () => setView({ filter: base, excluded: [], player: null })

  if (ownView) {
    const own = rows.find((row) => row.player.isCaller)
    const detail = own ? playerDetail(summary, own.player.playerId, hits) : null
    if (!own || !detail) return <EmptyFilter reset={reset} />
    return (
      <MemberView
        detail={detail}
        flags={flags}
        hits={hitsQuery}
        name={own.player.label ?? ""}
      />
    )
  }

  if (selected) {
    const detail = playerDetail(summary, selected.player.playerId, hits)
    if (!detail) return <EmptyFilter reset={reset} />
    const who = displayName(selected.player, flags)
    return (
      <PlayerView
        detail={detail}
        hits={hitsQuery}
        name={who.kind === "named" ? who.label : ""}
        nonKill={summary.filter.kills === "Exclude"}
        onBack={() => setView({ player: null }, "back")}
      />
    )
  }

  if (rows.length === 0) return <EmptyFilter reset={reset} />
  return (
    <WholeGuild
      breakdown={breakdown}
      excludedCount={excluded.length}
      onBreakdownChange={setBreakdown}
      // Only a filter or an exclusion can be cleared; a guild with one player has nothing to clear.
      reset={
        changedFilterCount(view.filter, base) > 0 || excluded.length > 0
          ? reset
          : null
      }
      summary={summary}
    />
  )
}

function WholeGuild({
  summary,
  excludedCount,
  breakdown,
  onBreakdownChange,
  reset,
}: {
  reset: (() => void) | null
  breakdown: BreakdownState
  onBreakdownChange: (state: BreakdownState) => void
  summary: GuildRaidSummary
  excludedCount: number
}) {
  const { t } = useTranslation("guildPerformance")
  const isMobile = useIsMobile()
  const charts = playerCharts(summary)
  const overall = summary.overall
  const nonKill = summary.filter.kills === "Exclude"

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="flex items-center gap-1 text-muted-foreground">
          <span className="font-semibold text-foreground">
            {t("performance.pi")}
          </span>
          <PiInfo testId="performance-pi-info" />
        </span>
        <span
          className="text-muted-foreground md:ml-auto"
          data-testid="performance-count"
        >
          {t("performance.players", { count: overall?.players ?? 0 })}
          {" · "}
          {t(nonKill ? "performance.nonKillHits" : "performance.hits", {
            count: overall?.hits ?? 0,
          })}
          {excludedCount > 0
            ? ` · ${t("performance.excludedCount", { count: excludedCount })}`
            : null}
        </span>
      </div>
      {charts === null ? (
        <EmptyState
          actions={
            reset ? (
              <Button onClick={reset} variant="outline">
                {t("filters.clear")}
              </Button>
            ) : undefined
          }
          testId="performance-not-enough"
          title={t("performance.notEnough")}
          variant={reset ? "no-match" : "empty"}
        />
      ) : isMobile ? (
        <MobileCharts charts={charts.charts} />
      ) : (
        <div
          className="grid grid-cols-1 gap-4 lg:grid-cols-2"
          data-testid="performance-charts"
        >
          {CHARTS.map((kind) => (
            <ChartCard chart={charts.charts[kind]} key={kind} />
          ))}
        </div>
      )}
      {charts === null ? null : (
        <Breakdown
          onStateChange={onBreakdownChange}
          players={charts.players}
          state={breakdown}
        />
      )}
    </div>
  )
}

/** The chart's rows as bars: the player's label, the value printed with its % against the baseline. */
function useChartRows(chart: PlayerChart, ranked = false): BarRow[] {
  const { flags, locale } = usePerformanceContext()
  const highlight = useHighlightMe()
  const { t } = useTranslation("guildPerformance")
  return chart.rows.map((row, index) => {
    const who = displayName(row.player, flags)
    const isCaller = who.kind === "named" && who.isCaller
    const percent = fmtSignedPct(row.ratio, locale)
    const text =
      chart.kind === "pi"
        ? `${fmtDecimal(row.value, 2, locale)} (${percent})`
        : chart.kind === "max"
          ? fmtPct(row.value, locale)
          : `${fmtCompact(row.value, locale)} (${percent})`
    const name = who.kind === "named" ? who.label : t("damage.guildmate")
    return {
      key: row.player.playerId,
      action: t("performance.openPlayer", { name, value: text }),
      label: (
        <>
          <TruncatedText>
            {who.kind === "named" ? who.label : t("damage.guildmate")}
          </TruncatedText>
          {isCaller && highlight ? <StatusChip kind="you" /> : null}
        </>
      ),
      // Against-the-baseline charts grow from their centre by the difference; max % grows from zero.
      value: chart.kind === "max" ? row.value : row.ratio - 1,
      band: row.band,
      text,
      highlight: isCaller && highlight,
      rank: ranked ? index + 1 : undefined,
    }
  })
}

/**
 * How a chart is drawn. PI, average and total grow both ways from their baseline (the difference, as in
 * V1), reaching the largest difference either way; max % grows from zero. Gridlines at round steps,
 * labelled like the values: PI as PI, the others as % against the baseline or of the guild max.
 */
function useChartGeometry(chart: PlayerChart): {
  diverging: boolean
  scale: number
  ticks: BarTick[]
} {
  const { locale } = usePerformanceContext()
  if (chart.kind === "max") {
    return {
      diverging: false,
      scale: chart.scale,
      ticks: chartTicks(chart.scale).map((value) => ({
        value,
        label: fmtPct(value, locale),
      })),
    }
  }
  const scale = divergingScale(chart.rows.map((row) => row.ratio - 1))
  return {
    diverging: true,
    scale,
    ticks: divergingTicks(scale).map((value) => ({
      value,
      label:
        chart.kind === "pi"
          ? fmtDecimal(1 + value, 2, locale)
          : fmtSignedPct(1 + value, locale),
    })),
  }
}

function useBaselineText(chart: PlayerChart) {
  const { t } = useTranslation("guildPerformance")
  const { locale } = usePerformanceContext()
  // From the chart, so the summary with exclusions applied names the max its bars are measured against.
  const value =
    chart.kind === "pi"
      ? fmtDecimal(1, 2, locale)
      : fmtCompact(chart.reference, locale)
  return t(`performance.charts.${chart.kind}.baseline`, { value })
}

function ChartCard({ chart }: { chart: PlayerChart }) {
  const { t } = useTranslation("guildPerformance")
  const card = useRef<HTMLElement>(null)
  const rows = useChartRows(chart)
  const baseline = useBaselineText(chart)
  const { diverging, scale, ticks } = useChartGeometry(chart)
  const openPlayer = useOpenPlayer()
  const title = t(`performance.charts.${chart.kind}.title`)
  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4"
      data-testid={`performance-chart-${chart.kind}`}
      ref={card}
    >
      <header className="flex items-center gap-2">
        <h2 className="flex-1 text-lg font-semibold">{title}</h2>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {chart.kind === "max" ? null : (
            <span
              aria-hidden
              className="h-3 border-l-2 border-dashed border-foreground/70"
            />
          )}
          {baseline}
          <ChartInfo kind={chart.kind} />
        </span>
        <CaptureButton
          fileName={`performance-${chart.kind}`}
          label={t("capture", { name: title })}
          target={card}
        />
      </header>
      <BarList
        // The diverging charts draw their own centre line; max % has none.
        baseline={null}
        diverging={diverging}
        dense
        label={t("performance.chartLabel", {
          title,
          count: chart.rows.length,
        })}
        onSelect={openPlayer}
        rows={rows}
        scale={scale}
        ticks={ticks}
      />
    </section>
  )
}

/** On a phone: one switcher over a ranked list. */
function MobileCharts({ charts }: { charts: Record<ChartKind, PlayerChart> }) {
  const { t } = useTranslation("guildPerformance")
  const [kind, setKind] = useState<ChartKind>("pi")
  const chart = charts[kind]
  const rows = useChartRows(chart, true)
  const { diverging, scale, ticks } = useChartGeometry(chart)
  const openPlayer = useOpenPlayer()
  const title = t(`performance.charts.${kind}.title`)
  const baseline = useBaselineText(chart)
  return (
    <section
      className="flex flex-col gap-3 rounded-lg border bg-card p-3"
      data-testid="performance-charts"
    >
      <SegmentedControl<ChartKind>
        label={t("performance.chart")}
        onValueChange={setKind}
        options={CHARTS.map((value) => ({
          value,
          label: t(`performance.charts.${value}.short`),
        }))}
        value={kind}
      />
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {chart.kind === "max" ? null : (
          <span
            aria-hidden
            className="h-3 border-l-2 border-dashed border-foreground/70"
          />
        )}
        {baseline}
        <ChartInfo kind={chart.kind} />
      </span>
      <BarList
        // The diverging charts draw their own centre line; max % has none.
        baseline={null}
        diverging={diverging}
        label={t("performance.chartLabel", { title, count: chart.rows.length })}
        onSelect={openPlayer}
        rows={rows}
        scale={scale}
        ticks={ticks}
      />
    </section>
  )
}

/** Guild totals (unconfirmed): the guild's average per encounter, in fight order. */
function GuildAverages({ summary }: { summary: GuildRaidSummary }) {
  const { t } = useTranslation("guildPerformance")
  const { locale } = usePerformanceContext()
  const display = useRaidBossDisplay()
  const enemies = summary.enemies ?? []
  const scale = Math.max(1, ...enemies.map((enemy) => enemy.averageDamage))
  return (
    <section
      className="flex flex-col gap-2 rounded-lg border bg-card p-4"
      data-testid="performance-charts"
    >
      <h2 className="text-lg font-semibold">
        {t("performance.unconfirmed.title")}
      </h2>
      <BarList
        baseline={null}
        label={t("performance.unconfirmed.label", { count: enemies.length })}
        rows={enemies.map((enemy) => ({
          key: `${enemy.difficulty}:${enemy.set}:${enemy.encounterIndex}`,
          label: (
            <>
              <EncounterIcon
                slot={enemy.encounterIndex}
                unitSetId={enemy.unitSetId}
              />
              <TruncatedText>
                {display.encounterName(enemy.unitSetId, enemy.encounterIndex)}
              </TruncatedText>
            </>
          ),
          value: enemy.averageDamage,
          band: null,
          text: fmtCompact(enemy.averageDamage, locale),
        }))}
        scale={scale}
      />
    </section>
  )
}
