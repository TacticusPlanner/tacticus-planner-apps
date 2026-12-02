import { useRef } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { useQuery } from "@tanstack/react-query"
import { Copy } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"

import {
  displayName,
  fmtCompact,
  fmtFull,
  guildRaidPerformanceQueries,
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
import { CaptureButton, StatTile } from "@/shared/ui"

import { usePerformanceContext } from "../../model/performance-context"
import {
  averagesByEnemy,
  enemyKey,
  rarityLines,
  selectHits,
} from "../../model/damage-view"
import { applyHitFilters } from "../../model/hit-filters"
import { byEncounterHighestFirst } from "../../model/leaderboard-view"
import { EmptyFilter, OwnOnlyNote } from "../performance-states"
import { HitCardFrame, HitList } from "./hit-table"

/** Damage (spec: guild-performance-damage): totals, an encounter list, and the selection's detail. */
export function DamageTab() {
  const { t } = useTranslation("guildPerformance")
  const { summary, view, setView, flags } = usePerformanceContext()
  const isMobile = useIsMobile()
  const display = useRaidBossDisplay()
  const hitsQuery = useQuery({
    ...guildRaidPerformanceQueries.hits(summary.season, view.filter),
    enabled: flags.seesOwnHits,
  })

  const enemies = summary.enemies ?? []
  if (!summary.overall || enemies.length === 0) {
    return (
      <EmptyFilter
        picked={t("damage.emptyPicked")}
        reset={() =>
          setView({
            filter: {
              bosses: null,
              encounters: "Boss",
              damage: "Battle",
              kills: "Exclude",
            },
          })
        }
      />
    )
  }

  const selected =
    enemies.find((enemy) => enemyKey(enemy) === view.encounter) ?? null
  const averages = averagesByEnemy(enemies)
  const ownRow = summary.players?.find((row) => row.player.isCaller) ?? null

  return (
    <div className="flex flex-col gap-4">
      {flags.level === "ownOnly" ? <OwnOnlyNote /> : null}
      {summary.totals ? <TotalsLine totals={summary.totals} /> : null}
      <div
        className={cn(
          "grid gap-4",
          !isMobile && "grid-cols-[minmax(0,18.75rem)_minmax(0,1fr)]"
        )}
      >
        <EncounterList
          enemies={enemies.toSorted(byEncounterHighestFirst)}
          onSelect={(key) => setView({ encounter: key })}
          ownRow={flags.level === "ownOnly" ? ownRow : null}
          overall={summary.overall}
          selected={view.encounter}
        />
        <EncounterDetail
          averages={averages}
          displayName={(enemy) =>
            display.encounterName(enemy.unitSetId, enemy.encounterIndex)
          }
          enemy={selected}
          hits={hitsQuery.data?.hits ?? null}
          hitsLoading={hitsQuery.isPending && flags.seesOwnHits}
          overall={summary.overall}
          ownRow={ownRow}
        />
      </div>
    </div>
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

function EncounterList({
  enemies,
  overall,
  selected,
  ownRow,
  onSelect,
}: {
  enemies: readonly GuildRaidEnemySummary[]
  overall: GuildRaidOverall
  selected: string | null
  ownRow: GuildRaidPlayerFigures | null
  onSelect: (key: string | null) => void
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const { locale } = usePerformanceContext()
  const display = useRaidBossDisplay()
  const isMobile = useIsMobile()
  const ownHits = (enemy: GuildRaidEnemySummary) =>
    ownRow?.enemies.find((row) => enemyKey(row) === enemyKey(enemy))?.hits ?? 0

  const row = (key: string | null, content: ReactNode, indent = false) => (
    <button
      aria-current={selected === key ? "true" : undefined}
      className={cn(
        "flex min-w-0 items-center gap-2 rounded-lg border interactive-surface p-2 text-left",
        selected === key
          ? "border-primary bg-primary/10"
          : "border-transparent",
        indent && !isMobile && "ml-6",
        isMobile && "w-56 shrink-0 border-border"
      )}
      key={key ?? "all"}
      onClick={() => onSelect(key)}
      type="button"
    >
      {content}
    </button>
  )

  return (
    <nav
      aria-label={t("guildPerformance:damage.encounters")}
      className={cn(
        "flex gap-1",
        isMobile ? "flex-row overflow-x-auto pb-2" : "flex-col"
      )}
      data-testid={
        isMobile ? "gp-mobile-encounter-picker" : "gp-dmg-encounters"
      }
    >
      {row(
        null,
        <span className="flex min-w-0 flex-col">
          <span className="font-medium">
            {t("guildPerformance:damage.allEncounters")}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {ownRow
              ? t("guildPerformance:damage.yourHits", { count: ownRow.hits })
              : t("guildPerformance:damage.hitsAvg", {
                  count: overall.hits ?? 0,
                  average: fmtCompact(overall.averageDamage, locale),
                })}
          </span>
        </span>
      )}
      {enemies.map((enemy) =>
        row(
          enemyKey(enemy),
          <>
            <EncounterIcon
              size="portrait-sm"
              slot={enemy.encounterIndex}
              unitSetId={enemy.unitSetId}
            />
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">
                {display.encounterName(enemy.unitSetId, enemy.encounterIndex)}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {t("guildPerformance:damage.raritySet", {
                  rarity: t(`progression:rarities.${enemy.difficulty}`, {
                    defaultValue: enemy.difficulty,
                  }),
                  set: enemy.set + 1,
                })}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {enemy.hits == null
                  ? t("guildPerformance:damage.guildAvg", {
                      average: fmtCompact(enemy.averageDamage, locale),
                    })
                  : t("guildPerformance:damage.hitsAvg", {
                      count: ownRow ? ownHits(enemy) : enemy.hits,
                      average: fmtCompact(enemy.averageDamage, locale),
                    })}
              </span>
            </span>
          </>,
          enemy.encounterIndex > 0
        )
      )}
    </nav>
  )
}

function EncounterDetail({
  enemy,
  overall,
  hits,
  hitsLoading,
  averages,
  ownRow,
  displayName: nameOf,
}: {
  enemy: GuildRaidEnemySummary | null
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
  const figures = enemy ?? overall
  const key = enemy ? enemyKey(enemy) : null
  const title = enemy
    ? nameOf(enemy)
    : t("guildPerformance:damage.allEncounters")
  const best = figures.topHits?.[0] ?? null
  const own = enemy
    ? (ownRow?.enemies.find((row) => enemyKey(row) === key) ?? null)
    : ownRow
  const selectedHits = hits ? selectHits(hits, key, view.player) : null
  const listedHits = selectedHits
    ? applyHitFilters(selectedHits, view.hits)
    : null

  const stats =
    flags.level === "ownOnly"
      ? [
          [
            t("guildPerformance:damage.stat.yourHits"),
            fmtFull(own?.hits ?? 0, locale),
          ],
          [
            t("guildPerformance:damage.stat.yourAvg"),
            fmtCompact(own?.averageDamage, locale),
          ],
          [
            t("guildPerformance:damage.stat.guildAvg"),
            fmtCompact(figures.averageDamage, locale),
          ],
          [
            t("guildPerformance:damage.stat.yourBest"),
            fmtCompact(own?.maxDamage, locale),
          ],
        ]
      : [
          [
            t("guildPerformance:damage.stat.hits"),
            fmtFull(figures.hits, locale),
          ],
          [
            t("guildPerformance:damage.stat.players"),
            fmtFull(figures.players, locale),
          ],
          [
            t("guildPerformance:damage.stat.guildAvg"),
            fmtCompact(figures.averageDamage, locale),
          ],
          [
            t("guildPerformance:damage.stat.best"),
            fmtCompact(figures.maxDamage, locale),
          ],
        ]

  const hidden =
    flags.level === "ownAndTotals" && figures.hits != null && selectedHits
      ? figures.hits - selectedHits.length
      : 0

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
        ) : null}
        <div className="flex min-w-0 flex-col">
          <h2 className="truncate text-lg font-semibold">{title}</h2>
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
          ) : null}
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
        {stats.map(([label, value]) => (
          <StatTile key={label} label={label} value={value} />
        ))}
      </div>
      {best && flags.level !== "ownOnly" ? <BestHit best={best} /> : null}
      {flags.isUnconfirmed ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          {t("guildPerformance:damage.confirmToSee")}
        </p>
      ) : hitsLoading ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t("guildPerformance:state.loading")}
        </p>
      ) : selectedHits ? (
        <>
          <div data-testid="gp-dmg-spread">
            <SpreadFor
              averages={averages}
              average={figures.averageDamage}
              hits={listedHits ?? selectedHits}
            />
          </div>
          {hidden > 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("guildPerformance:damage.hiddenHits", { count: hidden })}
            </p>
          ) : null}
          {selectedHits.length === 0 && !flags.seesOthers ? (
            <p className="text-sm text-muted-foreground">
              {t("guildPerformance:damage.notHitYet")}
            </p>
          ) : (
            <HitList
              allHits={selectedHits}
              averages={averages}
              byDamage={enemy !== null}
              filters={view.hits}
              hits={listedHits ?? selectedHits}
              onFiltersChange={(next) => setView({ hits: next })}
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
            <span className="truncate">
              {who.kind === "named" ? who.label : t("damage.guildmate")}
            </span>
            {who.kind === "named" && who.isCaller ? (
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
  return (
    <SpreadStrip
      average={average}
      locale={locale}
      points={hits.map((hit, index) => ({
        key: `${hit.completedAt}-${index}`,
        damage: hit.damageDealt,
        encounterAverage: averages.get(enemyKey(hit)) ?? null,
        isCaller: hit.player.isCaller,
      }))}
    />
  )
}
