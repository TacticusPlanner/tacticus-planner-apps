import { useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useVirtualizer } from "@tanstack/react-virtual"
import { ArrowDown, ArrowUp } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import {
  band,
  bandTextClass,
  displayName,
  fmtFull,
  fmtHp,
  fmtSignedPct,
  fmtTime,
  ratioTo,
  StatusChip,
  TeamStrip,
} from "@/entities/guild-raid/performance"
import type { GuildRaidHit } from "@/entities/guild-raid/performance"
import { EncounterIcon, useRaidBossDisplay } from "@/entities/raid-boss"
import { DIFFICULTIES } from "@/features/guild-raid-filters"

import { usePerformanceContext } from "../../model/performance-context"
import { enemyKey } from "../../model/damage-view"
import { useHighlightMe } from "../../model/highlight-me"
import { hasHitFilters } from "../../model/hit-filters"
import type { HitFilters } from "../../model/hit-filters"
import { HitFilterBar, HitFilterButton } from "./hit-filters"
import { useHitFilterOptions } from "./use-hit-filter-options"
import type {
  HitFilterColumn,
  HitFilterOptions,
} from "./use-hit-filter-options"

type SortKey = "player" | "target" | "time" | "damage" | "vsAvg" | "hp"
type Sort = { key: SortKey; descending: boolean }

const TOP = 10
const PAGE = 20
const ROW_REM = 3.25
/** Below this width the table's columns don't fit next to a full team, so the list shows cards instead. */
const TABLE_MIN_REM = 48
/** The same, with the Target column and the compact 132px team. */
const TABLE_WITH_TARGET_MIN_REM = 51
/** The team column is fixed at the full strip's 250px (15.625rem) (handout: Team strips). */
const GRID =
  "grid grid-cols-[minmax(0,1.6fr)_15.625rem_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,0.6fr)_minmax(0,1fr)] items-center gap-2"
/** With a Target column after the player, for hits on more than one encounter; the team is the compact
 * stack (132px, 8.25rem). */
const GRID_WITH_TARGET =
  "grid grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_8.25rem_minmax(6.75rem,0.9fr)_minmax(0,0.9fr)_minmax(0,0.6fr)_minmax(0,1fr)] items-center gap-2"

/** Orders hits by encounter: rarity, then set, then boss before its primes. */
const targetRank = (hit: GuildRaidHit) =>
  (DIFFICULTIES.indexOf(hit.difficulty) * 1000 + hit.set) * 10 +
  hit.encounterIndex

/**
 * The selection's hits. All encounters: every hit, newest first, virtualised. One encounter: by damage,
 * the top 10 and "Show all N hits". Hits on more than one encounter get a Target column with the
 * encounter's icon. Every column but the team sorts; Player, Target, Time and Team filter the list
 * (`filters`, applied to `hits` by the caller, which passes the unfiltered selection as `allHits`).
 * Phones, and a list too narrow for the table, show cards instead.
 */
export function HitList({
  hits,
  allHits,
  filters,
  onFiltersChange,
  averages,
  byDamage,
  title,
}: {
  /** The selection's hits after the list's filters. */
  hits: readonly GuildRaidHit[]
  /** The selection's hits before them: the filters' choices and the "of N" count. */
  allHits: readonly GuildRaidHit[]
  filters: HitFilters
  onFiltersChange: (filters: HitFilters) => void
  averages: Map<string, number>
  byDamage: boolean
  title: string
}) {
  const { t } = useTranslation("guildPerformance")
  const { flags } = usePerformanceContext()
  const isMobile = useIsMobile()
  const [list, setList] = useState<HTMLDivElement | null>(null)
  const showTarget = useMemo(
    () => new Set(allHits.map((hit) => enemyKey(hit))).size > 1,
    [allHits]
  )
  const options = useHitFilterOptions(allHits)
  const columns: HitFilterColumn[] = [
    ...(flags.seesOthers && options.player.length > 1
      ? (["player"] as const)
      : []),
    ...(showTarget ? (["target"] as const) : []),
    "time",
    ...(options.team.length > 0 ? (["team"] as const) : []),
  ]
  const filterProps = { filters, onChange: onFiltersChange, options }
  const empty =
    hits.length === 0 && hasHitFilters(filters) ? (
      <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
        {t("hitFilters.none")}
      </p>
    ) : null
  const fitsTable = useFitsWidth(
    list,
    (showTarget ? TABLE_WITH_TARGET_MIN_REM : TABLE_MIN_REM) * 16
  )
  const [sort, setSort] = useState<Sort>(
    byDamage
      ? { key: "damage", descending: true }
      : { key: "time", descending: true }
  )
  const [showAll, setShowAll] = useState(false)
  const [shown, setShown] = useState(PAGE)

  const sorted = useMemo(() => {
    const value = (hit: GuildRaidHit): number | string => {
      switch (sort.key) {
        case "player":
          return hit.player.label ?? ""
        case "target":
          return targetRank(hit)
        case "time":
          return hit.completedAt
        case "damage":
          return hit.damageDealt
        case "vsAvg":
          return ratioTo(hit.damageDealt, averages.get(enemyKey(hit))) ?? -1
        case "hp":
          return hit.remainingHp
      }
    }
    return hits.toSorted((a, b) => {
      const left = value(a)
      const right = value(b)
      const order = left < right ? -1 : left > right ? 1 : 0
      return sort.descending ? -order : order
    })
  }, [hits, sort, averages])

  const limited = byDamage && !showAll ? sorted.slice(0, TOP) : sorted

  if (isMobile || !fitsTable) {
    return (
      <div
        className="flex flex-col gap-2"
        data-testid="gp-dmg-hits"
        ref={setList}
      >
        <HitFilterBar
          {...filterProps}
          columns={columns}
          shown={hits.length}
          total={allHits.length}
          withButtons
        />
        {empty}
        {sorted.slice(0, shown).map((hit, index) => (
          <HitCard
            averages={averages}
            hit={hit}
            key={`${hit.completedAt}-${index}`}
            showTarget={showTarget}
          />
        ))}
        {shown < sorted.length ? (
          <Button
            onClick={() => setShown((count) => count + PAGE)}
            variant="outline"
          >
            {t("damage.loadMore")}
          </Button>
        ) : null}
      </div>
    )
  }

  return (
    <div
      className="flex flex-col gap-2"
      data-testid="gp-dmg-hits"
      ref={setList}
    >
      <h3 className="text-sm font-medium">
        {byDamage ? t("damage.hitsOn", { name: title }) : t("damage.everyHit")}
      </h3>
      <HitFilterBar
        {...filterProps}
        columns={columns}
        shown={hits.length}
        total={allHits.length}
        withButtons={false}
      />
      <HitGrid
        averages={averages}
        columns={columns}
        filterProps={filterProps}
        hits={limited}
        onSort={(key) =>
          setSort((current) => ({
            key,
            descending:
              current.key === key
                ? !current.descending
                : key !== "player" && key !== "target",
          }))
        }
        showTarget={showTarget}
        sort={sort}
        virtual={!byDamage}
      />
      {empty}
      {byDamage && !showAll && sorted.length > TOP ? (
        <Button
          className="self-start"
          onClick={() => setShowAll(true)}
          variant="outline"
        >
          {t("damage.showAll", { count: sorted.length })}
        </Button>
      ) : null}
    </div>
  )
}

/** Whether `element` is at least `width` px wide; true until it has been measured. */
function useFitsWidth(element: HTMLElement | null, width: number) {
  const [fits, setFits] = useState(true)
  useEffect(() => {
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setFits(entry.contentRect.width >= width)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [element, width])
  return fits
}

function HitGrid({
  hits,
  averages,
  sort,
  onSort,
  virtual,
  showTarget,
  columns,
  filterProps,
}: {
  hits: readonly GuildRaidHit[]
  averages: Map<string, number>
  sort: Sort
  onSort: (key: SortKey) => void
  virtual: boolean
  showTarget: boolean
  columns: readonly HitFilterColumn[]
  filterProps: {
    filters: HitFilters
    onChange: (filters: HitFilters) => void
    options: HitFilterOptions
  }
}) {
  const { t } = useTranslation("guildPerformance")
  const scroller = useRef<HTMLDivElement>(null)
  const rowPx = ROW_REM * 16
  const virtualizer = useVirtualizer({
    count: hits.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => rowPx,
    overscan: 8,
    enabled: virtual,
  })

  const header = (
    key: SortKey | null,
    label: string,
    alignEnd = false,
    filter: HitFilterColumn | null = null
  ) => (
    <span
      aria-sort={
        key && sort.key === key
          ? sort.descending
            ? "descending"
            : "ascending"
          : undefined
      }
      className={cn(filter && "flex min-w-0 items-center gap-0.5")}
      role="columnheader"
    >
      {key ? (
        <Pressable
          className={cn(
            "inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground",
            alignEnd && "ml-auto"
          )}
          onClick={() => onSort(key)}
          type="button"
        >
          {label}
          {sort.key === key ? (
            sort.descending ? (
              <ArrowDown aria-hidden className="size-icon-sm" />
            ) : (
              <ArrowUp aria-hidden className="size-icon-sm" />
            )
          ) : null}
        </Pressable>
      ) : (
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
      )}
      {filter && columns.includes(filter) ? (
        <HitFilterButton column={filter} {...filterProps} />
      ) : null}
    </span>
  )

  const rows = virtual
    ? virtualizer.getVirtualItems()
    : hits.map((_, index) => ({ index, start: index * rowPx, key: index }))

  return (
    <div
      aria-rowcount={hits.length + 1}
      className="rounded-lg border"
      role="table"
    >
      <div
        className={cn(
          showTarget ? GRID_WITH_TARGET : GRID,
          "border-b bg-muted/50 px-3 py-2"
        )}
        role="row"
      >
        {header("player", t("damage.col.player"), false, "player")}
        {showTarget
          ? header("target", t("damage.col.target"), false, "target")
          : null}
        {header(null, t("damage.col.comp"), false, "team")}
        {header("time", t("damage.col.time"), false, "time")}
        {header("damage", t("damage.col.damage"), true)}
        {header("vsAvg", t("damage.col.vsAvg"), true)}
        {header("hp", t("damage.col.hp"))}
      </div>
      <div className={cn(virtual && "h-110 overflow-y-auto")} ref={scroller}>
        <div
          className="relative"
          style={virtual ? { height: virtualizer.getTotalSize() } : undefined}
        >
          {rows.map((row) => {
            const hit = hits[row.index]
            if (!hit) return null
            return (
              <HitRow
                averages={averages}
                hit={hit}
                key={row.key}
                rowIndex={row.index + 2}
                showTarget={showTarget}
                style={
                  virtual
                    ? {
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        transform: `translateY(${row.start}px)`,
                      }
                    : undefined
                }
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}

function HitRow({
  hit,
  averages,
  style,
  rowIndex,
  showTarget,
}: {
  hit: GuildRaidHit
  averages: Map<string, number>
  style?: React.CSSProperties
  rowIndex: number
  showTarget: boolean
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const { flags, locale } = usePerformanceContext()
  const highlight = useHighlightMe()
  const display = useRaidBossDisplay()
  const who = displayName(hit.player, flags)
  const ratio = ratioTo(hit.damageDealt, averages.get(enemyKey(hit)))
  const tone =
    ratio == null ? "text-muted-foreground" : bandTextClass[band(ratio)]
  const hpShare =
    hit.maximumHp > 0 ? (hit.remainingHp / hit.maximumHp) * 100 : 0

  return (
    <div
      aria-rowindex={rowIndex}
      className={cn(
        showTarget ? GRID_WITH_TARGET : GRID,
        "h-13 border-b px-3 text-sm last:border-b-0",
        highlight && hit.player.isCaller && "bg-primary/10"
      )}
      role="row"
      style={style}
    >
      <span className="flex min-w-0 items-center gap-1" role="cell">
        <span className="truncate">
          {who.kind === "named" ? who.label : t("damage.guildmate")}
        </span>
        {who.kind === "named" && who.isCaller && highlight ? (
          <StatusChip kind="you" />
        ) : null}
        {who.kind === "named" && who.isFormer ? (
          <StatusChip kind="former" />
        ) : null}
      </span>
      {showTarget ? (
        <span className="flex min-w-0 items-center gap-2" role="cell">
          <EncounterIcon
            size="portrait-sm"
            slot={hit.encounterIndex}
            unitSetId={hit.unitSetId}
          />
          <span className="flex min-w-0 flex-col">
            <span className="truncate">
              {display.encounterName(hit.unitSetId, hit.encounterIndex)}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {t("damage.raritySet", {
                rarity: t(`progression:rarities.${hit.difficulty}`, {
                  defaultValue: hit.difficulty,
                }),
                set: hit.set + 1,
              })}
            </span>
          </span>
        </span>
      ) : null}
      <span role="cell">
        <TeamStrip layout={showTarget ? "compact" : "full"} units={hit.units} />
      </span>
      <span className="text-xs text-muted-foreground tabular-nums" role="cell">
        {fmtTime(hit.completedAt, locale)}
      </span>
      <span
        className={cn("text-right font-medium tabular-nums", tone)}
        role="cell"
      >
        {fmtFull(hit.damageDealt, locale)}
      </span>
      <span className={cn("text-right tabular-nums", tone)} role="cell">
        {fmtSignedPct(ratio, locale)}
      </span>
      <span className="flex min-w-0 flex-col items-start gap-1" role="cell">
        <span
          aria-hidden
          className="h-1.5 w-full max-w-20 overflow-hidden rounded-full bg-muted"
        >
          <span
            className="block h-full bg-band-below"
            style={{ width: `${hpShare}%` }}
          />
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {fmtHp(hit.remainingHp, hit.maximumHp, locale)}
        </span>
      </span>
    </div>
  )
}

function HitCard({
  hit,
  averages,
  showTarget,
}: {
  hit: GuildRaidHit
  averages: Map<string, number>
  /** Hits on more than one encounter: the encounter's icon, name and rarity. */
  showTarget: boolean
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const { flags, locale } = usePerformanceContext()
  const highlight = useHighlightMe()
  const display = useRaidBossDisplay()
  const who = displayName(hit.player, flags)
  const ratio = ratioTo(hit.damageDealt, averages.get(enemyKey(hit)))
  const tone =
    ratio == null ? "text-muted-foreground" : bandTextClass[band(ratio)]
  return (
    <HitCardFrame
      highlight={highlight && hit.player.isCaller}
      team={hit.units}
      text={
        <>
          <span className="flex items-baseline gap-2">
            <span className={cn("text-lg font-semibold tabular-nums", tone)}>
              {fmtFull(hit.damageDealt, locale)}
            </span>
            <span className={cn("text-sm tabular-nums", tone)}>
              {fmtSignedPct(ratio, locale)}
            </span>
          </span>
          <span className="flex min-w-0 items-center gap-1 text-sm">
            <span className="truncate">
              {who.kind === "named" ? who.label : t("damage.guildmate")}
            </span>
            {who.kind === "named" && who.isCaller && highlight ? (
              <StatusChip kind="you" />
            ) : null}
          </span>
          {showTarget ? (
            <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <EncounterIcon
                size="icon"
                slot={hit.encounterIndex}
                unitSetId={hit.unitSetId}
              />
              <span className="truncate">
                <span className="text-foreground">
                  {display.encounterName(hit.unitSetId, hit.encounterIndex)}
                </span>{" "}
                ·{" "}
                {t("damage.raritySet", {
                  rarity: t(`progression:rarities.${hit.difficulty}`, {
                    defaultValue: hit.difficulty,
                  }),
                  set: hit.set + 1,
                })}{" "}
                · {fmtTime(hit.completedAt, locale)}
              </span>
            </span>
          ) : (
            <span className="truncate text-xs text-muted-foreground">
              {display.encounterName(hit.unitSetId, hit.encounterIndex)} ·{" "}
              {fmtTime(hit.completedAt, locale)}
            </span>
          )}
        </>
      }
    />
  )
}

/**
 * A hit card: 88px tall at every width so the list stays simple, the words on the left and the team on the right:
 * the full strip once the card is 480px wide, the overlapped stack below that (handout: Team strips).
 */
export function HitCardFrame({
  text,
  team,
  highlight = false,
  muted = false,
}: {
  text: React.ReactNode
  team: GuildRaidHit["units"] | null | undefined
  /** The caller's own hit. */
  highlight?: boolean
  /** A summary card (Best hit) rather than a row of the list. */
  muted?: boolean
}) {
  return (
    <div className="@container">
      <div
        className={cn(
          "flex h-22 items-center gap-3 rounded-lg border px-3",
          muted && "bg-muted/50",
          highlight && "bg-primary/10"
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">{text}</div>
        <TeamStrip
          className="@min-[30rem]:hidden"
          layout="stack"
          units={team}
        />
        <TeamStrip
          className="hidden @min-[30rem]:inline-flex"
          layout="full"
          units={team}
        />
      </div>
    </div>
  )
}
