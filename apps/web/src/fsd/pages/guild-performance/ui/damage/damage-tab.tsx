import { useRef } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { useQuery } from "@tanstack/react-query"
import { Copy } from "lucide-react"
import { toast } from "@workspace/ui/lib/toast"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import {
  band,
  bandTextClass,
  displayName,
  fmtCompact,
  fmtFull,
  fmtSignedPct,
  guildRaidPerformanceQueries,
  hasHitDetail,
  SpreadStrip,
  StatusChip,
} from "@/entities/guild-raid/performance"
import type {
  GuildRaidEnemySummary,
  GuildRaidHit,
  GuildRaidOverall,
  GuildRaidPlayerFigures,
  GuildRaidTotals,
} from "@/entities/guild-raid/performance"
import { EncounterIcon, useRaidBossDisplay } from "@/entities/raid-boss"
import { CaptureButton, StatTile, TruncatedText } from "@/shared/ui"

import { usePerformanceContext } from "../../model/performance-context"
import {
  averagesByEnemy,
  enemyKey,
  rarityLines,
  setRanges,
} from "../../model/damage-view"
import { encounterFigures } from "../../model/encounter-figures"
import { useHighlightMe } from "../../model/highlight-me"
import {
  hitFilterColumns,
  keepHidden,
  withinColumns,
} from "../../model/hit-filters"
import { byEncounterHighestFirst } from "../../model/leaderboard-view"
import { DetailNotKept, EmptyFilter, OwnOnlyNote } from "../performance-states"
import { HitCardFrame, HitList } from "./hit-table"

/**
 * Damage (spec: guild-performance-damage): totals, then the detail of every encounter in the view, or of
 * the one encounter the hit list's Target filter picks.
 */
export function DamageTab() {
  const { summary, view, setView, flags, base, seasonDetail } =
    usePerformanceContext()
  const display = useRaidBossDisplay()
  // A summarised season keeps no hits: the API answers 409, so they're never asked for.
  const hitDetail = hasHitDetail(seasonDetail)
  const hitsQuery = useQuery({
    ...guildRaidPerformanceQueries.hits(summary.season, view.filter),
    enabled: flags.seesOwnHits && hitDetail,
  })

  const enemies = summary.enemies ?? []
  if (!summary.overall || enemies.length === 0) {
    return <EmptyFilter reset={() => setView({ filter: base })} />
  }

  // One picked target shows that encounter's own figures. A summarised season has no Target filter to clear a pick
  // with, so a pick made on a full season waits there, in the URL, and applies again on the next full season.
  const targets = hitDetail ? view.hits.targets : []
  const [target] = targets
  const selected =
    targets.length === 1
      ? (enemies.find((enemy) => enemyKey(enemy) === target) ?? null)
      : null
  // The header's encounters: the picked targets, else every encounter in the view, highest first.
  const picked = enemies.filter((enemy) => targets.includes(enemyKey(enemy)))
  const inView = (picked.length > 1 ? picked : enemies).toSorted(
    byEncounterHighestFirst
  )
  const averages = averagesByEnemy(enemies)
  const ownRow = summary.players?.find((row) => row.player.isCaller) ?? null

  return (
    <div className="flex flex-col gap-4">
      {flags.level === "ownOnly" ? <OwnOnlyNote /> : null}
      {summary.totals ? <TotalsLine totals={summary.totals} /> : null}
      <EncounterDetail
        averages={averages}
        displayName={(enemy) =>
          display.encounterName(enemy.unitSetId, enemy.encounterIndex)
        }
        enemy={selected}
        // A disabled query keeps its cache: a season summarised since its hits were read shows none of them.
        hits={hitDetail ? (hitsQuery.data?.hits ?? null) : null}
        hitsLoading={hitsQuery.isPending && flags.seesOwnHits && hitDetail}
        hitDetail={hitDetail}
        season={summary.season}
        combination={picked.length > 1}
        inView={inView}
        overall={summary.overall}
        ownRow={ownRow}
      />
    </div>
  )
}

/** Up to this many encounter icons overlap in the header; the rest read "+N". */
const STACK_MAX = 5

/** The encounters in view as overlapping round icons, each named in its tooltip, then "+N". */
function EncounterStack({
  enemies,
}: {
  enemies: readonly GuildRaidEnemySummary[]
}) {
  const shown = enemies.slice(0, STACK_MAX)
  const more = enemies.length - shown.length
  return (
    <span className="flex shrink-0 items-center" data-testid="gp-dmg-stack">
      {shown.map((enemy, index) => (
        <span
          className={cn(
            "relative rounded-full ring-2 ring-card",
            index > 0 && "-ml-3"
          )}
          key={enemyKey(enemy)}
          style={{ zIndex: shown.length - index }}
        >
          <EncounterIcon
            size="portrait-sm"
            slot={enemy.encounterIndex}
            unitSetId={enemy.unitSetId}
          />
        </span>
      ))}
      {more > 0 ? (
        <span className="-ml-2 flex size-portrait-sm items-center justify-center rounded-full bg-muted text-xs font-medium tabular-nums ring-2 ring-card">
          +{more}
        </span>
      ) : null}
    </span>
  )
}

function TotalsLine({ totals }: { totals: GuildRaidTotals }) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const { summary, locale } = usePerformanceContext()

  const copy = async () => {
    const lines = rarityLines(summary).map((line) =>
      t("guildPerformance:damage.copyLine", {
        season: summary.season,
        rarity: t(`progression:rarities.${line.difficulty}`, {
          defaultValue: line.difficulty,
        }),
        hits: line.hits,
        average: fmtCompact(line.average, locale),
        best: fmtCompact(line.best, locale),
        by:
          line.bestBy === "you"
            ? t("guildPerformance:damage.copyYou")
            : (line.bestBy ?? t("guildPerformance:damage.guildmate")),
      })
    )
    try {
      await navigator.clipboard.writeText(lines.join("\n"))
      toast.success(t("guildPerformance:damage.copied"))
    } catch {
      toast.error(t("guildPerformance:damage.copyFailed"))
    }
  }

  return (
    <div
      className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border bg-card p-3"
      data-testid="gp-dmg-totals"
    >
      <Figure
        label={t("guildPerformance:damage.totals.damage")}
        value={fmtCompact(totals.battleDamage, locale)}
      />
      <Figure
        label={t("guildPerformance:damage.totals.hits")}
        value={fmtFull(totals.battleHits, locale)}
      />
      <Figure
        label={t("guildPerformance:damage.totals.bombs")}
        value={fmtFull(totals.bombs, locale)}
      />
      <Figure
        label={t("guildPerformance:damage.totals.kills")}
        value={fmtFull(totals.mainBossKills, locale)}
      />
      <span className="text-xs text-muted-foreground">
        {t("guildPerformance:damage.totals.caption")}
      </span>
      <Button className="ml-auto" onClick={() => void copy()} variant="outline">
        <Copy />
        {t("guildPerformance:damage.copy")}
      </Button>
    </div>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex flex-col">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold tabular-nums">{value}</span>
    </span>
  )
}

function EncounterDetail({
  enemy,
  overall,
  hits,
  hitsLoading,
  averages,
  ownRow,
  inView,
  combination,
  hitDetail,
  season,
  displayName: nameOf,
}: {
  /** The season keeps each hit: else the spread and the hit list give way to the detail-isn't-kept note. */
  hitDetail: boolean
  season: number
  enemy: GuildRaidEnemySummary | null
  /** Without one picked target: the picked targets, else every encounter in the view. */
  inView: readonly GuildRaidEnemySummary[]
  /** Two or more targets are picked: the header shows their icons and names, not "All encounters". */
  combination: boolean
  overall: GuildRaidOverall
  hits: readonly GuildRaidHit[] | null
  hitsLoading: boolean
  averages: Map<string, number>
  ownRow: GuildRaidPlayerFigures | null
  displayName: (enemy: { unitSetId: string; encounterIndex: number }) => string
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const { flags, view, setView, locale } = usePerformanceContext()
  const card = useRef<HTMLElement>(null)
  const key = enemy ? enemyKey(enemy) : null
  // Only the shown columns filter: a Target pick stops counting once the hits are on one encounter.
  const columns = hits ? hitFilterColumns(hits, flags.seesOthers) : null
  const filters = columns ? withinColumns(view.hits, columns) : view.hits
  const {
    listedHits,
    summaryFigures,
    figures,
    own,
    guild,
    averageRatio,
    hidden,
  } = encounterFigures({ hits, filters, enemy, overall, ownRow, flags })
  const names = inView.map(nameOf)
  const title = enemy
    ? nameOf(enemy)
    : !combination
      ? t("guildPerformance:damage.allEncounters")
      : names.length <= 3
        ? names.join(", ")
        : t("guildPerformance:damage.namesMore", {
            names: names.slice(0, 3).join(", "),
            more: names.length - 3,
          })
  const best = figures.topHits?.[0] ?? null
  const picked = filters.players
  const who =
    picked.length === 1
      ? (hits?.find((hit) => hit.player.playerId === picked[0])?.player.label ??
        t("guildPerformance:damage.guildmate"))
      : t("guildPerformance:damage.stat.playersCount", {
          count: picked.length,
        })

  const stats: { label: string; value: string; caption?: ReactNode }[] =
    flags.level === "ownOnly"
      ? [
          {
            label: t("guildPerformance:damage.stat.yourHits"),
            value: fmtFull(own?.hits ?? 0, locale),
          },
          {
            label: t("guildPerformance:damage.stat.yourAvg"),
            value: fmtCompact(own?.averageDamage, locale),
          },
          {
            label: t("guildPerformance:damage.stat.guildAvg"),
            value: fmtCompact(summaryFigures.averageDamage, locale),
          },
          {
            label: t("guildPerformance:damage.stat.yourBest"),
            value: fmtCompact(own?.maxDamage, locale),
          },
        ]
      : [
          {
            label: t("guildPerformance:damage.stat.hits"),
            value: fmtFull(figures.hits, locale),
          },
          {
            label: t("guildPerformance:damage.stat.players"),
            value: fmtFull(figures.players, locale),
          },
          guild
            ? {
                label: t("guildPerformance:damage.stat.pickedAvg", { who }),
                value: fmtCompact(figures.averageDamage, locale),
                caption: (
                  <>
                    {t("guildPerformance:damage.stat.guildAvgCaption", {
                      value: fmtCompact(guild.averageDamage, locale),
                    })}
                    {averageRatio == null ? null : (
                      <span className={bandTextClass[band(averageRatio)]}>
                        {" · "}
                        {fmtSignedPct(averageRatio, locale)}
                      </span>
                    )}
                  </>
                ),
              }
            : {
                label: t("guildPerformance:damage.stat.guildAvg"),
                value: fmtCompact(figures.averageDamage, locale),
              },
          guild
            ? {
                label: t("guildPerformance:damage.stat.pickedBest", { who }),
                value: fmtCompact(figures.maxDamage, locale),
                caption: t("guildPerformance:damage.stat.guildBestCaption", {
                  value: fmtCompact(guild.maxDamage, locale),
                }),
              }
            : {
                label: t("guildPerformance:damage.stat.best"),
                value: fmtCompact(figures.maxDamage, locale),
              },
        ]

  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4"
      ref={card}
    >
      <header className="flex items-center gap-3">
        {enemy ? (
          <EncounterIcon
            size="portrait-md"
            slot={enemy.encounterIndex}
            unitSetId={enemy.unitSetId}
          />
        ) : combination ? (
          <EncounterStack enemies={inView} />
        ) : null}
        <div className="flex min-w-0 flex-col">
          <h2 className="min-w-0 text-lg font-semibold">
            <TruncatedText>{title}</TruncatedText>
          </h2>
          {enemy ? (
            <span className="text-sm text-muted-foreground">
              {t("guildPerformance:damage.detailCaption", {
                rarity: t(`progression:rarities.${enemy.difficulty}`, {
                  defaultValue: enemy.difficulty,
                }),
                set: enemy.set + 1,
                slot: t(
                  `guildPerformance:damage.slot.${enemy.encounterIndex === 0 ? "boss" : enemy.encounterIndex === 1 ? "left" : "right"}`
                ),
              })}
            </span>
          ) : (
            <TruncatedText className="text-sm text-muted-foreground">
              {t("guildPerformance:damage.encountersCaption", {
                count: inView.length,
                ranges: setRanges(inView)
                  .map(({ difficulty, runs }) =>
                    t("guildPerformance:damage.raritySet", {
                      rarity: t(`progression:rarities.${difficulty}`, {
                        defaultValue: difficulty,
                      }),
                      set: runs.join(", "),
                    })
                  )
                  .join(", "),
              })}
            </TruncatedText>
          )}
        </div>
        <span className="ml-auto" data-testid="gp-dmg-capture">
          <CaptureButton
            fileName={`guild-performance-${key ?? "all"}`}
            label={t("guildPerformance:capture", { name: title })}
            target={card}
          />
        </span>
      </header>
      <div
        className="grid grid-cols-2 gap-2 md:grid-cols-4"
        data-testid="gp-dmg-stats"
      >
        {stats.map((stat) => (
          <StatTile
            caption={stat.caption}
            key={stat.label}
            label={stat.label}
            value={stat.value}
          />
        ))}
      </div>
      {best && flags.level !== "ownOnly" ? <BestHit best={best} /> : null}
      {flags.isUnconfirmed ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          {t("guildPerformance:damage.confirmToSee")}
        </p>
      ) : !hitDetail ? (
        <DetailNotKept season={season} />
      ) : hitsLoading ? (
        <div
          aria-label={t("guildPerformance:state.loading")}
          className="flex flex-col gap-2"
          role="status"
        >
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : hits ? (
        <>
          <div data-testid="gp-dmg-spread">
            <SpreadFor
              averages={averages}
              average={
                guild?.averageDamage ??
                figures.averageDamage ??
                summaryFigures.averageDamage
              }
              hits={listedHits ?? hits}
            />
          </div>
          {hidden > 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("guildPerformance:damage.hiddenHits", { count: hidden })}
            </p>
          ) : null}
          {hits.length === 0 && !flags.seesOthers ? (
            <p className="text-sm text-muted-foreground">
              {t("guildPerformance:damage.notHitYet")}
            </p>
          ) : (
            <HitList
              // The sort starts again for each selection: by damage for one target, newest first for all.
              key={key ?? "all"}
              allHits={hits}
              averages={averages}
              byDamage={enemy !== null}
              filters={filters}
              hits={listedHits ?? hits}
              onFiltersChange={(next) =>
                setView({
                  hits: columns ? keepHidden(next, view.hits, columns) : next,
                })
              }
              title={title}
            />
          )}
        </>
      ) : null}
    </section>
  )
}

function BestHit({
  best,
}: {
  best: NonNullable<GuildRaidOverall["topHits"]>[number]
}) {
  const { t } = useTranslation("guildPerformance")
  const { flags, locale } = usePerformanceContext()
  const highlight = useHighlightMe()
  const who = displayName(best.player, flags)
  return (
    <HitCardFrame
      muted
      team={best.units}
      text={
        <>
          <span className="text-xs text-muted-foreground">
            {t("damage.bestHit")}
          </span>
          <span className="text-lg font-semibold tabular-nums">
            {fmtFull(best.damage, locale)}
          </span>
          <span className="flex min-w-0 items-center gap-1 text-sm">
            <TruncatedText>
              {who.kind === "named" ? who.label : t("damage.guildmate")}
            </TruncatedText>
            {who.kind === "named" && who.isCaller && highlight ? (
              <StatusChip kind="you" />
            ) : null}
          </span>
        </>
      }
    />
  )
}

function SpreadFor({
  hits,
  average,
  averages,
}: {
  hits: readonly GuildRaidHit[]
  average: number
  averages: Map<string, number>
}) {
  const { locale } = usePerformanceContext()
  const highlight = useHighlightMe()
  return (
    <SpreadStrip
      average={average}
      locale={locale}
      points={hits.map((hit, index) => ({
        key: `${hit.completedAt}-${index}`,
        damage: hit.damageDealt,
        encounterAverage: averages.get(enemyKey(hit)) ?? null,
        isCaller: highlight && hit.player.isCaller,
      }))}
    />
  )
}
