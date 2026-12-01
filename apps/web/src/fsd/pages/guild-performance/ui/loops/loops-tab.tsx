import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useQuery } from "@tanstack/react-query"
import { Info } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"

import {
  fmtDecimal,
  fmtFull,
  fmtHp,
  OutcomeMark,
  StatusChip,
  tokensPer10M,
} from "@/entities/guild-raid/performance"
import type {
  GuildRaidDifficulty,
  GuildRaidLoopSummary,
} from "@/entities/guild-raid/performance"
import { guildRaidSettingsQueries } from "@/entities/guild-raid/setting"
import { EncounterIcon, useRaidBossDisplay } from "@/entities/raid-boss"
import {
  CaptureButton,
  HintTrigger,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  SegmentedControl,
  StatTile,
} from "@/shared/ui"

import { usePerformanceContext } from "../../model/performance-context"
import {
  groupLoops,
  loopCount,
  loopTiles,
  metricValue,
  modifiersByCard,
  rowTokens,
} from "../../model/loops-view"
import type {
  BossLoops,
  LoopMetric,
  LoopModifiers,
} from "../../model/loops-view"
import { byRarityThenSet } from "../../model/leaderboard-view"
import { OwnOnlyNote } from "../performance-states"

const METRICS: readonly LoopMetric[] = [
  "tokens",
  "efficiency",
  "players",
  "bombs",
]
type Scale = "board" | "boss"

/** Loops (spec: guild-performance-loops): a card per boss with a bar per loop, tiles and a boss dialog. */
export function LoopsTab() {
  const { t } = useTranslation("guildPerformance")
  const { summary } = usePerformanceContext()
  const isMobile = useIsMobile()
  const [metric, setMetric] = useState<LoopMetric>("tokens")
  const [scale, setScale] = useState<Scale>("board")
  const [open, setOpen] = useState<string | null>(null)
  // The leaders' modifiers for the shown season; a caller without access or a failed read shows none.
  const modifiersQuery = useQuery({
    ...guildRaidSettingsQueries.modifiers(summary.season),
    retry: false,
  })
  const modifiers = modifiersQuery.data
    ? modifiersByCard(modifiersQuery.data.encounters)
    : null

  if (!summary.loops) return <OwnOnlyNote />

  // The boss pick chooses the cards; loops themselves are season-wide.
  const picked = new Set(
    summary.filter.bosses.map((pick) => `${pick.bossId}:${pick.difficulty}`)
  )
  const cards = groupLoops(summary.loops).filter(
    (card) =>
      card.unitSetId === null ||
      picked.has(`${card.unitSetId}:${card.difficulty}`)
  )
  const count = loopCount(summary.loops)
  const live = !summary.seasons.find(
    (season) => season.season === summary.season
  )?.final
  const values = cards.flatMap((card) =>
    [...card.rows.values()].map((row) => metricValue(row, metric) ?? 0)
  )
  const boardMax = Math.max(1, ...values)

  if (cards.length === 0) {
    return (
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t("loops.atAGlance")}</h2>
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          {t("loops.none")}
        </p>
      </section>
    )
  }

  const openCard = cards.find((card) => card.key === open) ?? null
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-lg border bg-card p-3">
        <div className="flex flex-wrap items-center gap-3">
          <span data-testid="gp-loops-metric">
            {isMobile ? (
              <Select
                onValueChange={(value) => setMetric(value as LoopMetric)}
                value={metric}
              >
                <SelectTrigger aria-label={t("loops.metric")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {METRICS.map((key) => (
                    <SelectItem key={key} value={key}>
                      {t(`loops.metrics.${key}.label`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <SegmentedControl<LoopMetric>
                label={t("loops.metric")}
                onValueChange={setMetric}
                options={METRICS.map((key) => ({
                  value: key,
                  label: t(`loops.metrics.${key}.label`),
                }))}
                value={metric}
              />
            )}
          </span>
          {isMobile ? null : (
            <span data-testid="gp-loops-scale">
              <SegmentedControl<Scale>
                label={t("loops.scale")}
                onValueChange={setScale}
                options={[
                  {
                    value: "board",
                    label: t("loops.scales.board"),
                    hint: t("loops.scales.boardHint"),
                  },
                  {
                    value: "boss",
                    label: t("loops.scales.boss"),
                    hint: t("loops.scales.bossHint"),
                  },
                ]}
                value={scale}
              />
            </span>
          )}
          <Legend />
        </div>
        <p className="text-xs text-muted-foreground">
          {t(`loops.metrics.${metric}.definition`)}
        </p>
      </div>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t("loops.atAGlance")}</h2>
        <p className="text-xs text-muted-foreground">
          {t("loops.atAGlanceNote")}
        </p>
        {/* Side by side, the highest rarity first: the loop's bosses compare across in one row. */}
        <div
          className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] md:overflow-visible md:px-0 md:pb-0"
          data-testid="gp-loops-cards"
        >
          {cards.toSorted(byRarityThenSet).map((card, index) => (
            <LoopCard
              card={card}
              count={count}
              first={index === 0}
              key={card.key}
              live={live}
              max={
                scale === "board"
                  ? boardMax
                  : Math.max(
                      1,
                      ...[...card.rows.values()].map(
                        (row) => metricValue(row, metric) ?? 0
                      )
                    )
              }
              metric={metric}
              onOpen={() => setOpen(card.key)}
            />
          ))}
        </div>
      </section>
      <SummaryTiles
        loops={summary.loops}
        shown={(row) =>
          cards.some(
            (card) => card.difficulty === row.difficulty && card.set === row.set
          )
        }
      />
      {openCard ? (
        <BossDialog
          card={openCard}
          count={count}
          live={live}
          modifiers={modifiers?.get(openCard.key) ?? null}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  )
}

function Legend() {
  const { t } = useTranslation("guildPerformance")
  const isMobile = useIsMobile()
  const content = (
    <span className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      <Swatch className="bg-slot-left" label={t("loops.legend.left")} />
      <Swatch className="bg-slot-boss" label={t("loops.legend.boss")} />
      <Swatch className="bg-slot-right" label={t("loops.legend.right")} />
      {(["Killed", "Alive", "Skipped"] as const).map((outcome) => (
        <span className="flex items-center gap-1" key={outcome}>
          <OutcomeMark outcome={outcome} />
          {t(`outcome.${outcome}`)}
        </span>
      ))}
    </span>
  )
  if (!isMobile) return <span className="ml-auto">{content}</span>
  return (
    <HintTrigger
      className="ml-auto"
      hint={content}
      label={t("loops.legend.title")}
    >
      <Info aria-hidden />
    </HintTrigger>
  )
}

function Swatch({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span aria-hidden className={cn("size-3 rounded-xs", className)} />
      {label}
    </span>
  )
}

function useCardTitle(card: BossLoops) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const display = useRaidBossDisplay()
  return t("guildPerformance:loops.cardTitle", {
    rarity: t(`progression:rarities.${card.difficulty}`, {
      defaultValue: card.difficulty,
    }),
    set: card.set + 1,
    name: card.unitSetId
      ? display.name(card.unitSetId)
      : t("guildPerformance:loops.unknownBoss"),
  })
}

function LoopCard({
  card,
  count,
  metric,
  max,
  live,
  first,
  onOpen,
}: {
  card: BossLoops
  count: number
  metric: LoopMetric
  max: number
  live: boolean
  first: boolean
  onOpen: () => void
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const { locale } = usePerformanceContext()
  const display = useRaidBossDisplay()
  const ref = useRef<HTMLElement>(null)
  const title = useCardTitle(card)

  return (
    <section
      aria-label={title}
      className="flex w-60 shrink-0 snap-start flex-col gap-2 rounded-lg border bg-card p-3 md:w-auto"
      data-testid={first ? "gp-loops-card" : undefined}
      ref={ref}
    >
      <header className="flex items-center gap-1">
        <button
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md interactive-surface p-1 text-left"
          onClick={onOpen}
          type="button"
        >
          {card.unitSetId ? (
            <EncounterIcon
              size="portrait-sm"
              slot={0}
              unitSetId={card.unitSetId}
            />
          ) : null}
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">
              {card.unitSetId
                ? display.name(card.unitSetId)
                : t("guildPerformance:loops.unknownBoss")}
            </span>
            <span className="text-xs text-muted-foreground">
              {t("guildPerformance:damage.raritySet", {
                rarity: t(`progression:rarities.${card.difficulty}`, {
                  defaultValue: card.difficulty,
                }),
                set: card.set + 1,
              })}
            </span>
          </span>
        </button>
        <CaptureButton
          fileName={`loops-${card.key}`}
          label={t("capture", { name: title })}
          target={ref}
        />
      </header>
      <ol className="flex flex-col gap-1.5">
        {Array.from({ length: count }, (_, index) => index + 1).map((loop) => {
          const row = card.rows.get(loop)
          const running = live && loop === count
          return (
            <li className="flex flex-col gap-1 text-sm" key={loop}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  {t("loops.loop", { loop })}
                  {running ? <StatusChip kind="now" /> : null}
                </span>
                {row ? (
                  <span className="tabular-nums">
                    {metric === "tokens"
                      ? t("loops.tokensValue", {
                          boss: row.bossHits,
                          left: row.leftPrimeHits,
                          right: row.rightPrimeHits,
                        })
                      : metric === "efficiency"
                        ? fmtDecimal(metricValue(row, metric), 2, locale)
                        : fmtFull(metricValue(row, metric), locale)}
                  </span>
                ) : null}
              </div>
              {row ? (
                <div className="flex items-center gap-1.5">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <Bar
                      max={max}
                      metric={metric}
                      row={row}
                      running={running}
                    />
                  </span>
                  <OutcomeMark outcome={row.leftPrimeOutcome} />
                  <OutcomeMark outcome={row.bossOutcome} />
                  <OutcomeMark outcome={row.rightPrimeOutcome} />
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {t("loops.notReached")}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function Bar({
  row,
  metric,
  max,
  running,
}: {
  row: GuildRaidLoopSummary
  metric: LoopMetric
  max: number
  running: boolean
}) {
  const width = (value: number) => `${Math.min(100, (value / max) * 100)}%`
  const stripes = running
    ? "bg-[repeating-linear-gradient(45deg,transparent_0_0.25rem,var(--background)_0.25rem_0.5rem)]"
    : ""
  if (metric === "tokens") {
    return (
      <span
        aria-hidden
        className="flex h-3 overflow-hidden rounded-xs bg-muted"
      >
        <span
          className={cn("h-full bg-slot-left", stripes)}
          style={{ width: width(row.leftPrimeHits) }}
        />
        <span
          className={cn("h-full bg-slot-boss", stripes)}
          style={{ width: width(row.bossHits) }}
        />
        <span
          className={cn("h-full bg-slot-right", stripes)}
          style={{ width: width(row.rightPrimeHits) }}
        />
      </span>
    )
  }
  return (
    <span aria-hidden className="flex h-3 overflow-hidden rounded-xs bg-muted">
      <span
        className={cn("h-full bg-muted-foreground", stripes)}
        style={{ width: width(metricValue(row, metric) ?? 0) }}
      />
    </span>
  )
}

function SummaryTiles({
  loops,
  shown,
}: {
  loops: readonly GuildRaidLoopSummary[]
  shown: (row: { difficulty: GuildRaidDifficulty; set: number }) => boolean
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const { locale } = usePerformanceContext()
  const display = useRaidBossDisplay()
  const tiles = loopTiles(loops, shown)
  const rarity = (difficulty: string) =>
    t(`progression:rarities.${difficulty}`, { defaultValue: difficulty })
  const ref = useRef<HTMLElement>(null)

  const trend =
    tiles.tokensPerLoop === null || tiles.firstLoopTokens === null
      ? t("guildPerformance:loops.tiles.needsLoop")
      : tiles.tokensPerLoop <= tiles.firstLoopTokens
        ? t("guildPerformance:loops.tiles.down", {
            tokens: tiles.firstLoopTokens,
          })
        : t("guildPerformance:loops.tiles.up", {
            tokens: tiles.firstLoopTokens,
          })

  return (
    <section
      className="flex flex-col gap-2"
      data-testid="gp-loops-summary"
      ref={ref}
    >
      <header className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">
          {t("guildPerformance:loops.tiles.title")}
        </h2>
        <span className="ml-auto">
          <CaptureButton
            fileName="loops-summary"
            label={t("guildPerformance:capture", {
              name: t("guildPerformance:loops.tiles.title"),
            })}
            target={ref}
          />
        </span>
      </header>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <StatTile
          caption={
            tiles.nowAt
              ? t("guildPerformance:loops.tiles.nowAt", {
                  rarity: rarity(tiles.nowAt.difficulty),
                  set: tiles.nowAt.set + 1,
                  days: fmtDecimal(tiles.daysPerLoop, 1, locale),
                })
              : undefined
          }
          label={t("guildPerformance:loops.tiles.completed")}
          value={fmtFull(tiles.completed, locale)}
        />
        <StatTile
          caption={trend}
          label={t("guildPerformance:loops.tiles.tokensPerLoop")}
          value={fmtDecimal(tiles.tokensPerLoop, 1, locale)}
        />
        <StatTile
          caption={
            tiles.leastEfficient?.unitSetId
              ? t("guildPerformance:loops.tiles.leastEfficientCaption", {
                  name: display.name(tiles.leastEfficient.unitSetId),
                })
              : undefined
          }
          label={t("guildPerformance:loops.tiles.leastEfficient")}
          value={
            tiles.leastEfficient
              ? t("guildPerformance:loops.tiles.raritySet", {
                  rarity: rarity(tiles.leastEfficient.difficulty),
                  set: tiles.leastEfficient.set + 1,
                })
              : "—"
          }
        />
        <StatTile
          caption={
            tiles.skippedPrimes.length === 0
              ? t("guildPerformance:loops.tiles.noneSkipped")
              : tiles.skippedPrimes
                  .map((skip) =>
                    t("guildPerformance:loops.tiles.skipped", {
                      rarity: rarity(skip.difficulty),
                      set: skip.set + 1,
                      loop: skip.loop,
                      side: t(`guildPerformance:loops.legend.${skip.side}`),
                    })
                  )
                  .join(", ")
          }
          label={t("guildPerformance:loops.tiles.primesSkipped")}
          value={fmtFull(tiles.skippedPrimes.length, locale)}
        />
      </div>
    </section>
  )
}

function BossDialog({
  card,
  count,
  live,
  modifiers,
  onClose,
}: {
  card: BossLoops
  count: number
  live: boolean
  modifiers: LoopModifiers | null
  onClose: () => void
}) {
  const { t } = useTranslation("guildPerformance")
  const { locale } = usePerformanceContext()
  const title = useCardTitle(card)
  const rows = [...card.rows.values()].toSorted((a, b) => a.loop - b.loop)
  const season = rows.reduce((sum, row) => sum + rowTokens(row), 0)
  const boss = rows.reduce((sum, row) => sum + row.bossHits, 0)
  const left = rows.reduce((sum, row) => sum + row.leftPrimeHits, 0)
  const right = rows.reduce((sum, row) => sum + row.rightPrimeHits, 0)
  const killed = rows.filter((row) => row.bossOutcome === "Killed").length
  const reached = rows.filter((row) => row.bossOutcome !== "NotStarted").length
  const efficiencies = rows
    .map((row) => tokensPer10M(rowTokens(row), row.bossMaximumHp))
    .filter((value): value is number => value !== null)
  const efficiency =
    efficiencies.length > 0
      ? efficiencies.reduce((a, b) => a + b, 0) / efficiencies.length
      : null

  return (
    <ResponsiveDialog
      onOpenChange={(next) => (next ? undefined : onClose())}
      open
      width="form"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody className="flex flex-col gap-4">
        {modifiers ? <ModifierLines modifiers={modifiers} /> : null}
        <ol className="flex flex-col divide-y">
          {Array.from({ length: count }, (_, index) => index + 1).map(
            (loop) => {
              const row = card.rows.get(loop)
              return (
                <li
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm"
                  key={loop}
                >
                  <span className="flex w-20 items-center gap-1 font-medium">
                    {t("loops.loop", { loop })}
                    {live && loop === count ? <StatusChip kind="now" /> : null}
                  </span>
                  {row ? (
                    <>
                      <span className="flex items-center gap-1 tabular-nums">
                        <OutcomeMark outcome={row.bossOutcome} />
                        {t("loops.dialog.boss", { tokens: row.bossHits })}
                      </span>
                      <span className="flex items-center gap-1 tabular-nums">
                        <OutcomeMark outcome={row.leftPrimeOutcome} />
                        {t("loops.dialog.left", { tokens: row.leftPrimeHits })}
                      </span>
                      <span className="flex items-center gap-1 tabular-nums">
                        <OutcomeMark outcome={row.rightPrimeOutcome} />
                        {t("loops.dialog.right", {
                          tokens: row.rightPrimeHits,
                        })}
                      </span>
                      <span className="text-muted-foreground tabular-nums">
                        {fmtHp(row.bossRemainingHp, row.bossMaximumHp, locale)}
                      </span>
                      <span className="text-muted-foreground tabular-nums">
                        {t("loops.dialog.bombsMembers", {
                          bombs: row.bombs,
                          members: row.members,
                        })}
                      </span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">
                      {t("loops.notReached")}
                    </span>
                  )}
                </li>
              )
            }
          )}
        </ol>
        <div className="grid grid-cols-2 gap-2">
          <StatTile
            label={t("loops.dialog.seasonTokens")}
            value={fmtFull(season, locale)}
          />
          <StatTile
            caption={t("loops.dialog.primesCaption", { left, right })}
            label={t("loops.dialog.bossVsPrimes")}
            value={fmtFull(boss, locale)}
          />
          <StatTile
            label={t("loops.dialog.killed")}
            value={`${killed} / ${reached}`}
          />
          <StatTile
            label={t("loops.dialog.efficiency")}
            value={fmtDecimal(efficiency, 2, locale)}
          />
        </div>
      </ResponsiveDialogBody>
    </ResponsiveDialog>
  )
}

/** The leaders' modifiers under the boss and each prime; an empty one is left out. Shown as typed. */
function ModifierLines({ modifiers }: { modifiers: LoopModifiers }) {
  const { t } = useTranslation("guildPerformance")
  const lines = (["boss", "left", "right"] as const).flatMap((side) => {
    const text = modifiers[side]
    return text ? [{ side, text }] : []
  })
  return (
    <section
      aria-label={t("loops.dialog.modifiers")}
      className="flex flex-col gap-1.5 rounded-lg border bg-muted/40 p-3"
      data-testid="gp-loops-modifiers"
    >
      <h3 className="text-sm font-medium">{t("loops.dialog.modifiers")}</h3>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
        {lines.map((line) => (
          <div className="contents" key={line.side}>
            <dt className="text-muted-foreground">
              {t(`loops.legend.${line.side}`)}
            </dt>
            <dd className="wrap-break-word">{line.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
