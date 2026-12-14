import { useRef } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { Copy } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { toast } from "@workspace/ui/lib/toast"
import { cn } from "@workspace/ui/lib/utils"

import {
  band,
  bandFillClass,
  bandTextClass,
  fmtCompact,
  fmtDecimal,
  fmtFull,
  fmtSignedPct,
  fmtTime,
  guildRaidPerformanceQueries,
  hasHitDetail,
  StatusChip,
  TeamStrip,
} from "@/entities/guild-raid/performance"
import type {
  GuildRaidHit,
  GuildRaidSummary,
} from "@/entities/guild-raid/performance"
import { EncounterIcon, useRaidBossDisplay } from "@/entities/raid-boss"
import { useDateLocale, useNow } from "@/shared/lib"
import { CaptureButton, EmptyState, StatTile, TruncatedText } from "@/shared/ui"

import { EMPTY_HIT_FILTERS } from "../../model/hit-filters"
import { usePerformanceContext } from "../../model/performance-context"
import { seasonLine } from "../../model/season-line"
import { FairShareInfo, PiInfo } from "../performance/explanations"
import { DetailNotKept, HitsState } from "../performance-states"
import type { HitsQueryState } from "../performance-states"
import { changedFilterCount, writeView } from "../../model/performance-filters"
import type {
  BestHit,
  EncounterComparison,
  YourSeason,
} from "../../model/your-overview-view"
import {
  bestHits,
  copyLinesFromFigures,
  discordRarities,
  encounterComparison,
  ownHits,
  yourSeason,
} from "../../model/your-overview-view"

/**
 * Your overview (spec: guild-performance-your-overview): the caller's season against the guild, per
 * encounter, and their best hits. Every level but No access sees it.
 */
export function YourOverviewTab() {
  const { t } = useTranslation("guildPerformance")
  const { summary, view, setView, base, flags, seasonDetail } =
    usePerformanceContext()
  // Clear filters only helps when a filter is set.
  const filtered = changedFilterCount(view.filter, base) > 0
  // A summarised season keeps no hits: Your best hits gives way to the detail-isn't-kept note.
  const hitDetail = hasHitDetail(seasonDetail)
  const hitsQuery = useQuery({
    ...guildRaidPerformanceQueries.hits(summary.season, view.filter),
    enabled: flags.seesOwnHits && hitDetail,
  })
  const hits = hitsQuery.data?.hits ?? []
  const season = flags.seesOwnHits ? yourSeason(summary) : null
  const comparison = encounterComparison(
    flags.seesOwnHits ? summary : { ...summary, players: [] }
  )

  return (
    <div className="flex flex-col gap-4">
      {flags.isUnconfirmed ? (
        <EmptyState
          testId="your-unconfirmed"
          title={t("yourOverview.unconfirmed")}
          variant="empty"
        />
      ) : season === null ? (
        <EmptyState
          actions={
            filtered ? (
              <Button
                onClick={() => setView({ filter: base })}
                variant="outline"
              >
                {t("filters.clear")}
              </Button>
            ) : undefined
          }
          testId="your-no-hits"
          title={t("yourOverview.noHits")}
          variant={filtered ? "no-match" : "empty"}
        />
      ) : (
        <SeasonCard season={season} summary={summary} />
      )}
      <Comparison comparison={comparison} />
      {season !== null ? (
        <BestHits
          best={bestHits(summary, hits)}
          hitDetail={hitDetail}
          hits={hits}
          hitsQuery={hitsQuery}
          season={season}
          summary={summary}
        />
      ) : null}
    </div>
  )
}

function SeasonCard({
  season,
  summary,
}: {
  season: YourSeason
  summary: GuildRaidSummary
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const { locale } = usePerformanceContext()
  const display = useRaidBossDisplay()
  const card = useRef<HTMLElement>(null)
  const dateLocale = useDateLocale()
  const now = useNow(60_000)
  const { row } = season
  const name = row.player.label ?? ""
  const shown = summary.seasons.find((item) => item.season === summary.season)
  const line = shown
    ? seasonLine(shown, now, dateLocale)
    : ({ kind: "plain" } as const)
  const seasonText =
    line.kind === "live"
      ? t("guildPerformance:yourOverview.seasonLive", {
          season: summary.season,
          n: line.n,
          m: line.m,
        })
      : line.kind === "dates"
        ? t("guildPerformance:yourOverview.seasonDates", {
            season: summary.season,
            range: line.range,
          })
        : t("guildPerformance:yourOverview.seasonN", {
            season: summary.season,
          })
  const piBand = row.pi == null ? null : band(row.pi)
  const damageBand =
    season.damageRatio == null ? null : band(season.damageRatio)

  const hitsCaption = [
    season.bombs != null && season.bombs > 0
      ? t("guildPerformance:yourOverview.bombs", { count: season.bombs })
      : null,
    season.guildHits != null
      ? t("guildPerformance:yourOverview.guildHits", {
          count: season.guildHits,
        })
      : null,
  ]
    .filter(Boolean)
    .join(" · ")
  const bestName = season.best
    ? display.encounterName(
        season.best.enemy.unitSetId,
        season.best.enemy.encounterIndex
      )
    : null

  return (
    <section
      aria-label={t("guildPerformance:yourOverview.season")}
      className="flex flex-col gap-3 rounded-lg border bg-card p-4"
      data-testid="your-season"
      ref={card}
    >
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 text-base font-semibold">
          <TruncatedText>{name}</TruncatedText>
        </h2>
        <StatusChip kind="you" />
        <span className="text-sm text-muted-foreground">{seasonText}</span>
        <span className="ml-auto">
          <CaptureButton
            fileName={`your-season-${summary.season}`}
            label={t("guildPerformance:capture", {
              name: t("guildPerformance:yourOverview.season"),
            })}
            target={card}
          />
        </span>
      </header>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          caption={
            season.fairShare != null && damageBand ? (
              <span className={bandTextClass[damageBand]}>
                {t("guildPerformance:yourOverview.vsFairShare", {
                  percent: fmtSignedPct(season.damageRatio, locale),
                  fairShare: fmtCompact(season.fairShare, locale),
                })}
              </span>
            ) : undefined
          }
          label={
            <span className="flex items-center gap-1">
              {t("guildPerformance:yourOverview.damage")}
              {season.fairShare != null ? (
                <FairShareInfo testId="your-fair-share-info" />
              ) : null}
            </span>
          }
          value={fmtCompact(row.damage, locale)}
        />
        <StatTile
          caption={hitsCaption || undefined}
          label={t("guildPerformance:yourOverview.hits")}
          value={fmtFull(row.hits, locale)}
        />
        <StatTile
          caption={
            piBand ? (
              <span className={bandTextClass[piBand]}>
                {t("guildPerformance:yourOverview.vsAverage", {
                  percent: fmtSignedPct(row.pi, locale),
                })}
              </span>
            ) : undefined
          }
          label={
            <span className="flex items-center gap-1">
              {t("guildPerformance:yourOverview.pi")}
              <PiInfo testId="your-pi-info" />
            </span>
          }
          value={fmtDecimal(row.pi, 2, locale)}
        />
        <StatTile
          caption={
            bestName
              ? season.best?.guildBest
                ? t("guildPerformance:yourOverview.bestGuild", {
                    name: bestName,
                  })
                : bestName
              : undefined
          }
          label={t("guildPerformance:yourOverview.best")}
          value={fmtCompact(row.maxDamage, locale)}
        />
      </div>
    </section>
  )
}

function Comparison({ comparison }: { comparison: EncounterComparison }) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const { locale } = usePerformanceContext()
  const display = useRaidBossDisplay()
  const isMobile = useIsMobile()
  const width = (value: number) =>
    `${Math.min(100, (value / comparison.scale) * 100)}%`
  if (comparison.rows.length === 0) return null

  return (
    <section
      className="flex flex-col gap-2 rounded-lg border bg-card p-4"
      data-testid="your-vs-guild"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {t("guildPerformance:yourOverview.vsGuildTitle")}
        </h2>
        <span className="flex flex-wrap items-center gap-x-3 text-xs">
          <span className="text-muted-foreground">
            {t("guildPerformance:yourOverview.key.guild")}
          </span>
          <span className="text-band-above">
            {t("guildPerformance:performance.breakdown.columns.above")}
          </span>
          <span className="text-band-around">
            {t("guildPerformance:performance.breakdown.columns.around")}
          </span>
          <span className="text-band-below">
            {t("guildPerformance:performance.breakdown.columns.below")}
          </span>
        </span>
      </div>
      <ul className="flex flex-col">
        {comparison.rows.map((row) => {
          const name = display.encounterName(
            row.enemy.unitSetId,
            row.enemy.encounterIndex
          )
          const detail = [
            t("guildPerformance:damage.raritySet", {
              rarity: t(`progression:rarities.${row.enemy.difficulty}`, {
                defaultValue: row.enemy.difficulty,
              }),
              set: row.enemy.set + 1,
            }),
            t(
              `guildPerformance:damage.slot.${row.enemy.encounterIndex === 0 ? "boss" : row.enemy.encounterIndex === 1 ? "left" : "right"}`
            ),
            row.you
              ? t("guildPerformance:performance.hits", { count: row.you.hits })
              : null,
          ]
            .filter(Boolean)
            .join(" · ")
          const values = (
            <span className="text-right text-xs tabular-nums">
              <span className="text-muted-foreground">
                {t("guildPerformance:yourOverview.guildValue", {
                  value: fmtCompact(row.guildAverage, locale),
                })}
              </span>
              {row.you ? (
                <>
                  {isMobile ? " · " : <br />}
                  {t("guildPerformance:yourOverview.youValue", {
                    value: fmtCompact(row.you.average, locale),
                  })}
                </>
              ) : null}
            </span>
          )
          return (
            <li
              className={cn(
                "grid items-center gap-x-3 gap-y-1 border-t py-2 first:border-t-0",
                isMobile
                  ? "grid-cols-[minmax(0,1fr)_auto]"
                  : "grid-cols-[minmax(0,14rem)_minmax(0,1fr)_7rem_3.5rem]"
              )}
              data-testid="your-vs-guild-row"
              key={row.key}
            >
              <span className="flex min-w-0 items-center gap-2">
                <EncounterIcon
                  size="portrait-sm"
                  slot={row.enemy.encounterIndex}
                  unitSetId={row.enemy.unitSetId}
                />
                <span className="flex min-w-0 flex-col">
                  <TruncatedText className="text-sm">{name}</TruncatedText>
                  <TruncatedText className="text-xs text-muted-foreground">
                    {detail}
                  </TruncatedText>
                </span>
              </span>
              <span
                aria-hidden
                className={cn(
                  "flex flex-col gap-1",
                  isMobile && "col-span-2 row-start-2"
                )}
              >
                <span
                  className="h-2 rounded-full bg-muted-foreground"
                  style={{ width: width(row.guildAverage) }}
                />
                {row.you ? (
                  <span
                    className={cn(
                      "h-2 rounded-full",
                      bandFillClass[row.you.band]
                    )}
                    style={{ width: width(row.you.average) }}
                  />
                ) : null}
              </span>
              {isMobile ? null : values}
              <span
                className={cn(
                  "text-right font-semibold tabular-nums",
                  row.you && bandTextClass[row.you.band]
                )}
              >
                {row.you ? fmtSignedPct(row.you.ratio, locale) : "—"}
              </span>
              {isMobile ? (
                <span className="col-span-2 row-start-3">{values}</span>
              ) : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function BestHits({
  best,
  hitDetail,
  hits,
  hitsQuery,
  season,
  summary,
}: {
  best: readonly BestHit[]
  /** The season keeps each hit; else the list is the note and Copy reads the per-enemy figures. */
  hitDetail: boolean
  hits: readonly GuildRaidHit[]
  /** Until the hits read succeeds, the list waits (or offers a retry) and Copy stays off. */
  hitsQuery: HitsQueryState
  season: YourSeason
  summary: GuildRaidSummary
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const { view, base, flags, locale } = usePerformanceContext()
  const display = useRaidBossDisplay()
  const isMobile = useIsMobile()
  const all = ownHits(hits).length
  const damageLink = `/guild/raid/damage?${writeView(
    {
      ...view,
      hits: { ...EMPTY_HIT_FILTERS, players: [season.row.player.playerId] },
      player: null,
      excluded: [],
    },
    base
  ).toString()}`

  const copy = async () => {
    const { row } = season
    const first = t("guildPerformance:yourOverview.copyFirst", {
      season: summary.season,
      name: row.player.label ?? "",
      pi: fmtDecimal(row.pi, 2, locale),
      damage: fmtCompact(row.damage, locale),
      hits: [
        t("guildPerformance:performance.hits", { count: row.hits }),
        season.bombs != null && season.bombs > 0
          ? t("guildPerformance:yourOverview.bombs", { count: season.bombs })
          : null,
      ]
        .filter(Boolean)
        .join(" "),
    })
    const rarities = hitDetail
      ? discordRarities(hits)
      : copyLinesFromFigures(season.row.enemies)
    const lines = rarities.map((line) =>
      t("guildPerformance:yourOverview.copyLine", {
        rarity: t(`progression:rarities.${line.difficulty}`, {
          defaultValue: line.difficulty,
        }),
        count: line.hits,
        average: fmtCompact(line.average, locale),
        best: fmtCompact(line.best, locale),
        boss: display.name(line.bestUnitSetId),
      })
    )
    try {
      await navigator.clipboard.writeText([first, ...lines].join("\n"))
      toast.success(t("guildPerformance:yourOverview.copied"))
    } catch {
      toast.error(t("guildPerformance:damage.copyFailed"))
    }
  }

  const target = (entry: BestHit) =>
    [
      display.encounterName(entry.hit.unitSetId, entry.hit.encounterIndex),
      t("guildPerformance:damage.raritySet", {
        rarity: t(`progression:rarities.${entry.hit.difficulty}`, {
          defaultValue: entry.hit.difficulty,
        }),
        set: entry.hit.set + 1,
      }),
      t(
        `guildPerformance:damage.slot.${entry.hit.encounterIndex === 0 ? "boss" : entry.hit.encounterIndex === 1 ? "left" : "right"}`
      ),
    ].join(" · ")

  return (
    <section
      className="flex flex-col gap-3 rounded-lg border bg-card p-4"
      data-testid="your-best-hits"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">
          {t("guildPerformance:yourOverview.bestHits")}
        </h2>
        <Button
          className="ml-auto"
          disabled={hitDetail && !hitsQuery.isSuccess}
          onClick={() => void copy()}
          variant="outline"
        >
          <Copy aria-hidden />
          {t("guildPerformance:yourOverview.copy")}
        </Button>
      </div>
      {!hitDetail ? (
        <DetailNotKept season={summary.season} />
      ) : !hitsQuery.isSuccess ? (
        <HitsState query={hitsQuery} />
      ) : best.length === 0 ? null : (
        <ol className="flex flex-col gap-2">
          {best.map((entry, index) => (
            <li
              className={cn(
                "grid items-center gap-3 rounded-md border p-2 text-sm",
                isMobile
                  ? "grid-cols-[1.5rem_minmax(0,1fr)]"
                  : "grid-cols-[1.5rem_minmax(0,16rem)_minmax(0,1fr)_9rem_7rem]"
              )}
              data-testid="your-best-hit"
              key={`${entry.hit.completedAt}-${index}`}
            >
              <span className="text-center font-semibold text-muted-foreground tabular-nums">
                {index + 1}
              </span>
              {isMobile ? (
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="flex items-baseline gap-2">
                    <span className="font-semibold tabular-nums">
                      {fmtFull(entry.hit.damageDealt, locale)}
                    </span>
                    {entry.band ? (
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          bandTextClass[entry.band]
                        )}
                      >
                        {fmtSignedPct(entry.ratio, locale)}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex min-w-0 items-center gap-2">
                    <EncounterIcon
                      slot={entry.hit.encounterIndex}
                      unitSetId={entry.hit.unitSetId}
                    />
                    <TruncatedText className="text-xs">
                      {target(entry)}
                    </TruncatedText>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {fmtTime(entry.hit.completedAt, locale)}
                  </span>
                  <TeamStrip layout="compact" units={entry.hit.units} />
                </span>
              ) : (
                <>
                  <span className="flex min-w-0 items-center gap-2">
                    <EncounterIcon
                      slot={entry.hit.encounterIndex}
                      unitSetId={entry.hit.unitSetId}
                    />
                    <TruncatedText>{target(entry)}</TruncatedText>
                  </span>
                  <TeamStrip units={entry.hit.units} />
                  <span className="whitespace-nowrap text-muted-foreground tabular-nums">
                    {fmtTime(entry.hit.completedAt, locale)}
                  </span>
                  <span className="flex flex-col items-end">
                    <span className="font-semibold tabular-nums">
                      {fmtFull(entry.hit.damageDealt, locale)}
                    </span>
                    {entry.band ? (
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          bandTextClass[entry.band]
                        )}
                      >
                        {fmtSignedPct(entry.ratio, locale)}
                      </span>
                    ) : null}
                  </span>
                </>
              )}
            </li>
          ))}
        </ol>
      )}
      {hitDetail && hitsQuery.isSuccess ? (
        <Link
          className="self-start text-sm font-medium text-primary underline-offset-2 hover:underline"
          data-testid="your-damage-link"
          to={damageLink}
        >
          {t("guildPerformance:yourOverview.allHits", { count: all })}
        </Link>
      ) : null}
      {flags.seesOthers ? null : (
        <p className="text-sm text-muted-foreground">
          {t("guildPerformance:yourOverview.othersHidden")}
        </p>
      )}
    </section>
  )
}
