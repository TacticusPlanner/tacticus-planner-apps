import { band } from "@/entities/guild-raid/performance"
import type {
  GuildRaidEnemySummary,
  GuildRaidHit,
  GuildRaidPlayerFigures,
  GuildRaidSummary,
} from "@/entities/guild-raid/performance"

import { enemyKey } from "./damage-view"

/**
 * Performance (spec: guild-performance-performance). Every figure the page shows comes from here, from
 * the summary for the page's filter (and the hits read for a hit strip): PI and every guild average are
 * the API's; this computes only fair share, percentages, bands, ranks and orders.
 */

type Band = ReturnType<typeof band>
type PlayerEnemyFigures = GuildRaidPlayerFigures["enemies"][number]

export const CHARTS = ["pi", "average", "total", "max"] as const
export type ChartKind = (typeof CHARTS)[number]

export type ChartRow = {
  player: GuildRaidPlayerFigures["player"]
  /** The bar's value: PI, average damage, total damage, or max as a fraction of the guild's max. */
  value: number
  /** `value` over the chart's baseline; the bar's printed percentage and band. */
  ratio: number
  /** Null for max %, which is neutral. */
  band: Band | null
}

export type PlayerChart = {
  kind: ChartKind
  baseline: number
  /** High to low. */
  rows: ChartRow[]
  /** The longest bar or the baseline, whichever is larger: the scale every bar shares. */
  scale: number
  /** What the baseline stands for in damage: the guild's max for Max % (100%), else the baseline. */
  reference: number
}

export type PlayerCharts = {
  /** Every player with a PI, ordered by PI, high to low. */
  players: GuildRaidPlayerFigures[]
  fairShare: number
  charts: Record<ChartKind, PlayerChart>
}

const byValue = (a: { value: number }, b: { value: number }) =>
  b.value - a.value

function chart(
  kind: ChartKind,
  baseline: number,
  rows: readonly Omit<ChartRow, "ratio" | "band">[],
  banded: boolean
): PlayerChart {
  const sorted = rows
    .map((row) => {
      const ratio = baseline > 0 ? row.value / baseline : 1
      return { ...row, ratio, band: banded ? band(ratio) : null }
    })
    .toSorted(byValue)
  return {
    kind,
    baseline,
    reference: baseline,
    rows: sorted,
    scale: Math.max(baseline, ...sorted.map((row) => row.value)),
  }
}

/**
 * Fair share: the filter's damage over the players who hit in it (`overall.hits` × `overall.averageDamage` ÷
 * `overall.players`, which is every row's damage over the rows). One definition for Performance and Your
 * overview; null where the level has no counts.
 */
export function fairShareOf(summary: GuildRaidSummary): number | null {
  const overall = summary.overall
  return overall?.hits != null && overall.players != null && overall.players > 0
    ? (overall.hits * overall.averageDamage) / overall.players
    : null
}

/**
 * The four per-player charts, or null with fewer than two players to compare. A player whose PI is null
 * (only hits on encounters averaging 0) is left out of every chart, not drawn at zero. Fair share is the
 * players' total damage over their count.
 */
export function playerCharts(summary: GuildRaidSummary): PlayerCharts | null {
  const players = (summary.players ?? [])
    .filter((row) => row.pi != null)
    .toSorted((a, b) => (b.pi ?? 0) - (a.pi ?? 0))
  if (players.length < 2) return null
  // Every row's damage over the rows, a null-PI row included (only the drawn bars leave those out). With
  // real data this equals fairShareOf (Your overview's, from `overall`).
  const rows = summary.players ?? []
  const fairShare = rows.reduce((sum, row) => sum + row.damage, 0) / rows.length
  const guildAverage = summary.overall?.averageDamage ?? 0
  const guildMax = summary.overall?.maxDamage ?? 0
  return {
    players,
    fairShare,
    charts: {
      pi: chart(
        "pi",
        1,
        players.map((row) => ({ player: row.player, value: row.pi ?? 0 })),
        true
      ),
      average: chart(
        "average",
        guildAverage,
        players.map((row) => ({
          player: row.player,
          value: row.averageDamage,
        })),
        true
      ),
      total: chart(
        "total",
        fairShare,
        players.map((row) => ({ player: row.player, value: row.damage })),
        true
      ),
      max: {
        ...chart(
          "max",
          1,
          players.map((row) => ({
            player: row.player,
            value: guildMax > 0 ? row.maxDamage / guildMax : 0,
          })),
          false
        ),
        reference: guildMax,
      },
    },
  }
}

/** Max as a whole percent of the guild's max, e.g. 0.86 → 86. */
export const maxPercent = (fraction: number) => Math.round(fraction * 100)

export type BreakdownChip = {
  key: string
  enemy: PlayerEnemyFigures
  /** The player's PI on this enemy; 1.00 is the guild's average there. */
  pi: number
  band: Band
}

export type BreakdownPlayerRow = {
  player: GuildRaidPlayerFigures["player"]
  chips: BreakdownChip[]
}

export type BreakdownEnemyRow = {
  key: string
  enemy: GuildRaidEnemySummary
  above: GuildRaidPlayerFigures["player"][]
  around: GuildRaidPlayerFigures["player"][]
  below: GuildRaidPlayerFigures["player"][]
}

/** Each encounter's place in the fight, from the summary's `enemies` (which come in fight order). */
const fightOrder = (summary: GuildRaidSummary) =>
  new Map(
    (summary.enemies ?? []).map((enemy, index) => [enemyKey(enemy), index])
  )

function chipsOf(row: GuildRaidPlayerFigures): BreakdownChip[] {
  return row.enemies.flatMap((enemy) =>
    enemy.pi == null
      ? []
      : [{ key: enemyKey(enemy), enemy, pi: enemy.pi, band: band(enemy.pi) }]
  )
}

/** "By token efficiency": players in PI order, each one's encounters best first. */
export function byEfficiency(
  players: readonly GuildRaidPlayerFigures[]
): BreakdownPlayerRow[] {
  return players.map((row) => ({
    player: row.player,
    chips: chipsOf(row).toSorted((a, b) => b.pi - a.pi),
  }))
}

/** "By encounter order": players in PI order, each one's encounters in fight order. */
export function byEncounterOrder(
  players: readonly GuildRaidPlayerFigures[],
  summary: GuildRaidSummary
): BreakdownPlayerRow[] {
  const order = fightOrder(summary)
  const place = (chip: BreakdownChip) => order.get(chip.key) ?? order.size
  return players.map((row) => ({
    player: row.player,
    chips: chipsOf(row).toSorted((a, b) => place(a) - place(b)),
  }))
}

/** "Per boss/prime": one row per encounter in fight order, its players split into the three bands. */
export function perEnemy(
  players: readonly GuildRaidPlayerFigures[],
  summary: GuildRaidSummary
): BreakdownEnemyRow[] {
  return (summary.enemies ?? []).flatMap((enemy) => {
    const key = enemyKey(enemy)
    const row: BreakdownEnemyRow = {
      key,
      enemy,
      above: [],
      around: [],
      below: [],
    }
    for (const player of players) {
      const figures = player.enemies.find((entry) => enemyKey(entry) === key)
      if (figures?.pi != null) row[band(figures.pi)].push(player.player)
    }
    return row.above.length + row.around.length + row.below.length > 0
      ? [row]
      : []
  })
}

export type PlayerEnemyBar = {
  key: string
  enemy: GuildRaidEnemySummary
  hits: number
  average: number
  guildAverage: number
  /** `average` over the guild's. */
  ratio: number
  band: Band
  /** The player's max over the guild's max there; null where the level has no guild max. */
  maxFraction: number | null
}

export type StripDot = {
  key: string
  damage: number
  /** The hit's damage over its encounter's guild average, minus 1: 0 is the average. */
  offset: number
  /** Where the dot sits on the −50% to +100% axis, 0 to 1 (offsets beyond are clamped to the ends). */
  position: number
  band: Band
  kill: boolean
}

export type PlayerDetail = {
  row: GuildRaidPlayerFigures
  /** 1-based by PI among the summary's players; null where the caller sees only their own row. */
  rank: number | null
  of: number
  bars: PlayerEnemyBar[]
  /** The largest average or guild average among `bars`: the bars' shared scale. */
  scale: number
  dots: StripDot[]
}

export const STRIP_MIN = -0.5
export const STRIP_MAX = 1

/** A hit's place on the strip: its offset clamped to −50%…+100%, as 0…1. */
export const stripPosition = (offset: number) =>
  (Math.min(STRIP_MAX, Math.max(STRIP_MIN, offset)) - STRIP_MIN) /
  (STRIP_MAX - STRIP_MIN)

/**
 * One player's view: their rank, their per-encounter averages and maxima against the guild's (in fight
 * order), and a dot per hit of theirs in `hits` against its encounter's average.
 */
export function playerDetail(
  summary: GuildRaidSummary,
  playerId: string,
  hits: readonly GuildRaidHit[]
): PlayerDetail | null {
  const rows = summary.players ?? []
  const row = rows.find((entry) => entry.player.playerId === playerId)
  if (!row) return null
  const ranked = rows
    .filter((entry) => entry.pi != null)
    .toSorted((a, b) => (b.pi ?? 0) - (a.pi ?? 0))
  const place = ranked.findIndex((entry) => entry.player.playerId === playerId)
  const enemies = new Map(
    (summary.enemies ?? []).map((enemy) => [enemyKey(enemy), enemy])
  )
  const order = fightOrder(summary)

  const bars = row.enemies
    .flatMap((figures): PlayerEnemyBar[] => {
      const key = enemyKey(figures)
      const enemy = enemies.get(key)
      if (!enemy || enemy.averageDamage <= 0) return []
      const ratio = figures.averageDamage / enemy.averageDamage
      return [
        {
          key,
          enemy,
          hits: figures.hits,
          average: figures.averageDamage,
          guildAverage: enemy.averageDamage,
          ratio,
          band: band(ratio),
          maxFraction:
            enemy.maxDamage != null && enemy.maxDamage > 0
              ? figures.maxDamage / enemy.maxDamage
              : null,
        },
      ]
    })
    .toSorted((a, b) => (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0))

  const dots = hits.flatMap((hit, index): StripDot[] => {
    if (hit.player.playerId !== playerId) return []
    const average = enemies.get(enemyKey(hit))?.averageDamage
    if (average == null || average <= 0) return []
    const ratio = hit.damageDealt / average
    return [
      {
        key: `${hit.completedAt}-${index}`,
        damage: hit.damageDealt,
        offset: ratio - 1,
        position: stripPosition(ratio - 1),
        band: band(ratio),
        kill: hit.remainingHp === 0,
      },
    ]
  })

  return {
    row,
    rank: ranked.length > 1 && place >= 0 ? place + 1 : null,
    of: ranked.length,
    bars,
    scale: Math.max(
      1,
      ...bars.flatMap((bar) => [bar.average, bar.guildAverage])
    ),
    dots,
  }
}

/** The member scale runs 0.5 to 1.5: where a PI sits on it, 0 to 1. */
export const scalePosition = (pi: number) => Math.min(1, Math.max(0, pi - 0.5))
