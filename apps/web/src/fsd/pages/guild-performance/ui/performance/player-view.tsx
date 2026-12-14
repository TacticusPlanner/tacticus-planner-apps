import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import {
  band,
  bandFillClass,
  bandTextClass,
  fmtCompact,
  fmtDecimal,
  fmtPct,
  fmtSignedPct,
  hasHitDetail,
  StatusChip,
} from "@/entities/guild-raid/performance"
import type { RaidAccessFlags } from "@/entities/guild-raid/performance"
import { EncounterIcon, useRaidBossDisplay } from "@/entities/raid-boss"
import { TruncatedText } from "@/shared/ui"

import type {
  PlayerDetail,
  PlayerEnemyBar,
  StripDot,
} from "../../model/performance-view"
import { usePerformanceContext } from "../../model/performance-context"
import { scalePosition } from "../../model/performance-view"
import {
  chartTicks,
  divergingScale,
  divergingTicks,
} from "../../model/chart-ticks"
import { BarList } from "./bar-list"
import { DetailNotKept, HitsState } from "../performance-states"
import type { HitsQueryState } from "../performance-states"
import { PiInfo } from "./explanations"

/** The strip's axis: −50% to +100%, the guild average a third of the way along. */
const AVERAGE_AT = `${(100 / 3).toFixed(3)}%`

function EnemyLabel({ bar }: { bar: PlayerEnemyBar }) {
  const display = useRaidBossDisplay()
  return (
    <>
      <EncounterIcon
        slot={bar.enemy.encounterIndex}
        unitSetId={bar.enemy.unitSetId}
      />
      <TruncatedText>
        {display.encounterName(bar.enemy.unitSetId, bar.enemy.encounterIndex)}
      </TruncatedText>
    </>
  )
}

/** Each of the player's hits as a dot against its encounter's guild average; killing blows hollow. */
function HitStrip({
  dots,
  title,
  hits,
}: {
  dots: readonly StripDot[]
  title: string
  /** The hits read the dots come from: until it succeeds the strip waits, or offers a retry. */
  hits: HitsQueryState
}) {
  const { t } = useTranslation("guildPerformance")
  const { locale, summary, seasonDetail } = usePerformanceContext()
  if (!hasHitDetail(seasonDetail))
    return <DetailNotKept season={summary.season} />
  const low = Math.min(...dots.map((dot) => dot.offset))
  const high = Math.max(...dots.map((dot) => dot.offset))
  return (
    <section
      className="flex flex-col gap-2 rounded-lg border bg-card p-4"
      data-testid="performance-strip"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {hits.isSuccess ? (
          <span className="text-xs text-muted-foreground">
            {t("performance.strip.caption", { count: dots.length })}
          </span>
        ) : null}
      </div>
      {hits.isSuccess ? (
        <>
          <div
            aria-label={
              dots.length === 0
                ? t("performance.strip.none")
                : t("performance.strip.label", {
                    count: dots.length,
                    low: fmtSignedPct(1 + low, locale),
                    high: fmtSignedPct(1 + high, locale),
                  })
            }
            className="relative h-16 rounded-md border bg-muted/40"
            role="img"
          >
            <span
              aria-hidden
              className="absolute inset-y-1 border-l-2 border-dashed border-foreground/70"
              style={{ left: AVERAGE_AT }}
            />
            {dots.map((dot, index) => (
              <span
                aria-hidden
                className={cn(
                  "absolute size-2.5 -translate-x-1/2 rounded-full",
                  dot.kill
                    ? "border-2 border-current bg-transparent"
                    : bandFillClass[dot.band],
                  dot.kill && bandTextClass[dot.band]
                )}
                data-kill={dot.kill ? "true" : undefined}
                data-position={dot.position.toFixed(3)}
                key={dot.key}
                style={{
                  left: `${dot.position * 100}%`,
                  // Spread the dots over the strip's height so equal hits stay visible.
                  // In % of the strip, so the dots stay inside it at any UI size (8–47 of its 64 units).
                  top: `${((8 + ((index * 11) % 40)) / 64) * 100}%`,
                }}
              />
            ))}
          </div>
          <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>{fmtSignedPct(0.5, locale)}</span>
            <span>{t("performance.strip.average")}</span>
            <span>{fmtSignedPct(1.5, locale)}</span>
            <span>{t("performance.strip.max")}</span>
          </div>
        </>
      ) : (
        <HitsState query={hits} />
      )}
    </section>
  )
}

/** The player's per-encounter average and max against the guild's, in fight order. */
function PerEnemyCharts({
  detail,
  showMax,
}: {
  detail: PlayerDetail
  showMax: boolean
}) {
  const { t } = useTranslation("guildPerformance")
  const { locale } = usePerformanceContext()
  const withMax = showMax && detail.bars.some((bar) => bar.maxFraction != null)
  const averageScale = divergingScale(detail.bars.map((bar) => bar.ratio - 1))
  return (
    <div
      className={cn("grid grid-cols-1 gap-4", withMax && "lg:grid-cols-2")}
      data-testid="performance-player-charts"
    >
      <section className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4">
        <h2 className="text-lg font-semibold">
          {t("performance.player.averageTitle")}
        </h2>
        {/* One baseline per row would mislead: each encounter's guild average is printed and the % is against it. */}
        <BarList
          baseline={null}
          diverging
          label={t("performance.player.averageLabel", {
            count: detail.bars.length,
          })}
          rows={detail.bars.map((bar) => ({
            key: bar.key,
            label: <EnemyLabel bar={bar} />,
            value: bar.ratio - 1,
            band: bar.band,
            text: `${fmtCompact(bar.average, locale)} (${fmtSignedPct(bar.ratio, locale)})`,
          }))}
          scale={averageScale}
          ticks={divergingTicks(averageScale).map((value) => ({
            value,
            label: fmtSignedPct(1 + value, locale),
          }))}
        />
      </section>
      {withMax ? (
        <section className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4">
          <h2 className="text-lg font-semibold">
            {t("performance.player.maxTitle")}
          </h2>
          {/* Measured against each encounter's top hit, so a line at 100% would sit at the edge. */}
          <BarList
            baseline={null}
            label={t("performance.player.maxLabel", {
              count: detail.bars.length,
            })}
            rows={detail.bars.flatMap((bar) =>
              bar.maxFraction == null
                ? []
                : [
                    {
                      key: bar.key,
                      label: <EnemyLabel bar={bar} />,
                      value: bar.maxFraction,
                      band: null,
                      text: t("performance.player.maxOf", {
                        percent: fmtPct(bar.maxFraction, locale),
                        max: fmtCompact(bar.enemy.maxDamage, locale),
                      }),
                    },
                  ]
            )}
            scale={1}
            ticks={chartTicks(1).map((value) => ({
              value,
              label: fmtPct(value, locale),
            }))}
          />
        </section>
      ) : null}
    </div>
  )
}

/** One player's view at Whole guild: summary bar, per-encounter charts and their hit strip. */
export function PlayerView({
  detail,
  name,
  nonKill,
  onBack,
  hits,
}: {
  detail: PlayerDetail
  name: string
  nonKill: boolean
  onBack: () => void
  hits: HitsQueryState
}) {
  const { t } = useTranslation("guildPerformance")
  const { locale } = usePerformanceContext()
  const pi = detail.row.pi
  return (
    <div className="flex flex-col gap-4" data-testid="performance-player">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-card p-4">
        <span className="min-w-0 text-lg font-bold">
          <TruncatedText>{name}</TruncatedText>
        </span>
        {pi == null ? null : (
          <span className="flex items-center gap-1">
            <span className={cn("text-lg font-bold", bandTextClass[band(pi)])}>
              {t("performance.player.pi", {
                pi: fmtDecimal(pi, 2, locale),
                percent: fmtSignedPct(pi, locale),
              })}
            </span>
            <PiInfo />
          </span>
        )}
        <span className="text-sm text-muted-foreground">
          {t(nonKill ? "performance.nonKillHits" : "performance.hits", {
            count: detail.row.hits,
          })}
          {detail.rank == null
            ? null
            : ` · ${t("performance.player.rank", { ordinal: true, count: detail.rank, of: detail.of })}`}
        </span>
        <Button className="ml-auto" onClick={onBack} variant="outline">
          {t("performance.player.back")}
        </Button>
      </div>
      <PerEnemyCharts detail={detail} showMax />
      <HitStrip
        dots={detail.dots}
        hits={hits}
        title={t("performance.player.stripTitle", { name })}
      />
    </div>
  )
}

/** The member view: the caller's PI on the 0.5–1.5 scale, their per-encounter bars and hit strip. */
export function MemberView({
  detail,
  flags,
  name,
  hits,
}: {
  detail: PlayerDetail
  flags: RaidAccessFlags
  name: string
  hits: HitsQueryState
}) {
  const { t } = useTranslation("guildPerformance")
  const { locale } = usePerformanceContext()
  const pi = detail.row.pi
  const piBand = pi == null ? null : band(pi)
  return (
    <div className="flex flex-col gap-4" data-testid="performance-member">
      <section
        className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-lg border bg-card p-5"
        data-testid="performance-charts"
      >
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            {t("performance.member.yourPi", { name })}
            <StatusChip kind="you" />
            <PiInfo testId="performance-pi-info" />
          </span>
          <span className="text-4xl font-bold tracking-tight tabular-nums">
            {fmtDecimal(pi, 2, locale)}
          </span>
          {piBand ? (
            <span className={cn("text-sm", bandTextClass[piBand])}>
              {t("performance.member.vsGuild", {
                percent: fmtSignedPct(pi, locale),
                band: t(`performance.bands.${piBand}`),
              })}
            </span>
          ) : null}
        </div>
        <div className="flex min-w-64 flex-1 flex-col gap-2">
          <div
            aria-label={t("performance.member.scaleLabel", {
              pi: fmtDecimal(pi, 2, locale),
            })}
            className="relative h-7"
            role="img"
          >
            <span
              aria-hidden
              className="absolute inset-x-0 top-2.5 flex h-1.5 overflow-hidden rounded-full"
            >
              <span className="flex-3 bg-band-below/40" />
              <span className="flex-4 bg-band-around/40" />
              <span className="flex-3 bg-band-above/40" />
            </span>
            <span
              aria-hidden
              className="absolute inset-y-0.5 left-1/2 border-l-2 border-dashed border-foreground/70"
            />
            {pi == null ? null : (
              <span
                aria-hidden
                className="absolute top-1 size-5 -translate-x-1/2 rounded-full border-3 border-background bg-primary"
                data-testid="performance-member-mark"
                style={{ left: `${scalePosition(pi) * 100}%` }}
              />
            )}
          </div>
          <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>{fmtDecimal(0.5, 2, locale)}</span>
            <span>{fmtDecimal(0.8, 2, locale)}</span>
            <span>
              {t("performance.member.average", {
                value: fmtDecimal(1, 2, locale),
              })}
            </span>
            <span>{fmtDecimal(1.2, 2, locale)}</span>
            <span>{fmtDecimal(1.5, 2, locale)}</span>
          </div>
        </div>
      </section>
      <PerEnemyCharts detail={detail} showMax={flags.seesTotals} />
      <HitStrip
        dots={detail.dots}
        hits={hits}
        title={t("performance.member.stripTitle")}
      />
      <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
        {t("performance.member.othersHidden")}
      </p>
    </div>
  )
}
