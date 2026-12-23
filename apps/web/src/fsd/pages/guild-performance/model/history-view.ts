import type { GuildRaidHistory } from "@/entities/guild-raid/performance"

import { chartTicks } from "./chart-ticks"

type HistoryRow = GuildRaidHistory["players"][number]
type Values = readonly (number | null)[]

/** How a line is drawn: one highlighted player, one of the top three (each its own colour), the median, or the rest. */
export type HistoryLineStyle = "primary" | 0 | 1 | 2 | "median" | "other"

export type HistoryLine = {
  key: string
  style: HistoryLineStyle
  /** Empty for the median, which the page names itself. */
  label: string
  values: Values
}

export type HistorySeason = {
  season: number
  live: boolean
  /** False when no hit of the season is in the filter, so nobody has a figure. */
  matched: boolean
}

type HistoryTableRow = HistorySeason & {
  pi: number | null
  /** Against the season before in the table that has a PI. */
  change: number | null
  hits: number | null
  rank: number | null
  ranked: number | null
}

export type HistoryView = {
  seasons: HistorySeason[]
  /** Back to front: the others, the median, then the highlighted. */
  lines: HistoryLine[]
  /** The y axis' ends. */
  min: number
  max: number
  ticks: number[]
  /** The Player select's options, by label. */
  options: { id: string; label: string }[]
  /** The single highlighted player, whom the table is about; null when it lists the median. */
  player: { id: string; label: string } | null
  /** Newest first. */
  table: HistoryTableRow[]
  /** Whether the caller's level shows ranks, whatever a response from before a change of level still holds. */
  seesRank: boolean
}

export type HistoryAccess = { seesOthers: boolean; seesOwnHits: boolean }

const AXIS_MIN = 0.5
const AXIS_MAX = 1.6
const TOP = 3

const label = (row: HistoryRow) => row.player.label ?? ""
const piOf = (row: HistoryRow): Values => row.cells.map((cell) => cell.pi)

/** The three with the highest PI in the newest season that has figures. */
function topRows(rows: readonly HistoryRow[], seasons: number): HistoryRow[] {
  for (let index = seasons - 1; index >= 0; index -= 1) {
    const withPi = rows.flatMap((row) => {
      const pi = row.cells[index]?.pi
      return pi == null ? [] : [{ row, pi }]
    })
    if (withPi.length > 0) {
      return withPi
        .toSorted((a, b) =>
          a.pi === b.pi ? label(a.row).localeCompare(label(b.row)) : b.pi - a.pi
        )
        .slice(0, TOP)
        .map(({ row }) => row)
    }
  }
  return []
}

/** The page's view of the history read (spec: guild-performance-history). `picked` is the URL's player. */
export function historyView(
  response: GuildRaidHistory,
  picked: string | null,
  { seesOthers, seesOwnHits }: HistoryAccess
): HistoryView {
  const last = response.seasons.length - 1
  const seasons = response.seasons.map((season, index) => ({
    season: season.season,
    // Only the newest season can be live: an older one that isn't final is one whose last read failed.
    live: index === last && !season.final,
    matched: season.matched,
  }))
  const current = response.players.filter((row) => !row.player.isFormer)
  const single = seesOthers
    ? current.find((row) => row.player.playerId === picked)
    : seesOwnHits
      ? current.find((row) => row.player.isCaller)
      : undefined
  const top =
    seesOthers && !single ? topRows(current, response.seasons.length) : []
  const others = seesOthers
    ? current.filter((row) => row !== single && !top.includes(row))
    : []
  const median = response.seasons.map((season) => season.median)

  const line = (row: HistoryRow, style: HistoryLineStyle): HistoryLine => ({
    key: row.player.playerId,
    style,
    label: label(row),
    values: piOf(row),
  })
  const lines = [
    ...others.map((row) => line(row, "other")),
    { key: "median", style: "median" as const, label: "", values: median },
    // The best one on top.
    ...top.map((row, index) => line(row, index as 0 | 1 | 2)).toReversed(),
    ...(single ? [line(single, "primary")] : []),
  ].filter(({ values }) => values.some((value) => value !== null))

  const drawn = lines.flatMap(({ values }) =>
    values.filter((value): value is number => value !== null)
  )
  // Widened to a whole tenth, so an outlying line keeps off the edge's rounding.
  const min = Math.min(
    AXIS_MIN,
    ...drawn.map((value) => Math.floor(value * 10) / 10)
  )
  const max = Math.max(
    AXIS_MAX,
    ...drawn.map((value) => Math.ceil(value * 10) / 10)
  )

  return {
    seasons,
    lines,
    min,
    max,
    ticks: axisTicks(min, max),
    options: current
      .map((row) => ({ id: row.player.playerId, label: label(row) }))
      .toSorted((a, b) => a.label.localeCompare(b.label)),
    player: single
      ? { id: single.player.playerId, label: label(single) }
      : null,
    table: tableRows(response, seasons, single ?? null),
    seesRank: seesOthers,
  }
}

/** Round gridlines between the axis' ends. */
function axisTicks(min: number, max: number): number[] {
  const step = chartTicks(max - min)[0]
  if (step === undefined) return []
  return chartTicks(max, max / step).filter((tick) => tick >= min)
}

function tableRows(
  response: GuildRaidHistory,
  seasons: readonly HistorySeason[],
  row: HistoryRow | null
): HistoryTableRow[] {
  let before: number | null = null
  return seasons
    .map((season, index): HistoryTableRow => {
      const cell = row?.cells[index]
      const pi = row
        ? (cell?.pi ?? null)
        : (response.seasons[index]?.median ?? null)
      const change = pi === null || before === null ? null : pi - before
      if (pi !== null) before = pi
      return {
        ...season,
        pi,
        change,
        hits: cell?.hits ?? null,
        rank: cell?.rank ?? null,
        ranked: response.seasons[index]?.rankedPlayers ?? null,
      }
    })
    .toReversed()
}

/** A season's place across the plot, 0…1: the middle of its column. */
export const seasonX = (index: number, count: number) => (index + 0.5) / count

/** A PI's place down the plot, 0 at the top…1. */
export const piY = (pi: number, { min, max }: { min: number; max: number }) =>
  (max - pi) / (max - min)

/**
 * A line's unbroken runs as `{index, pi}` points: a season without a PI ends one, and a run of one point is a dot.
 */
export function segments(values: Values): { index: number; pi: number }[][] {
  const runs: { index: number; pi: number }[][] = []
  let run: { index: number; pi: number }[] | null = null
  values.forEach((pi, index) => {
    if (pi === null) {
      run = null
      return
    }
    if (run === null) {
      run = []
      runs.push(run)
    }
    run.push({ index, pi })
  })
  return runs
}

/** The neighbouring seasons without a hit in the filter, as index ranges: each range gets one label. */
export function unmatchedRuns(
  seasons: readonly Pick<HistorySeason, "matched">[]
): { from: number; to: number }[] {
  const runs: { from: number; to: number }[] = []
  seasons.forEach(({ matched }, index) => {
    const last = runs.at(-1)
    if (matched) return
    if (last?.to === index - 1) last.to = index
    else runs.push({ from: index, to: index })
  })
  return runs
}

/** The seasons whose axis label shows; every other one goes when they don't fit, always keeping the newest. */
export const labelledSeasons = (count: number, every: 1 | 2) =>
  Array.from({ length: count }, (_, index) => index).filter(
    (index) => (count - 1 - index) % every === 0
  )

/** The names at the top lines' ends, as places down the plot moved apart to at least `gap` and kept inside it. */
export function endLabels(
  view: Pick<HistoryView, "lines" | "min" | "max">,
  gap: number
): { key: string; label: string; style: 0 | 1 | 2; y: number }[] {
  const placed = view.lines
    .flatMap(({ key, label: name, style, values }) => {
      const pi = values.findLast((value) => value !== null)
      return typeof style === "number" && pi != null
        ? [{ key, label: name, style, y: piY(pi, view) }]
        : []
    })
    .toSorted((a, b) => a.y - b.y)
  let floor = 0
  const down = placed.map((item) => {
    const y = Math.max(item.y, floor)
    floor = y + gap
    return { ...item, y }
  })
  let ceiling = 1
  return down
    .toReversed()
    .map((item) => {
      const y = Math.min(item.y, ceiling)
      ceiling = y - gap
      return { ...item, y }
    })
    .toReversed()
}

export type SeasonDetails = HistorySeason & {
  players: {
    key: string
    label: string
    style: HistoryLineStyle
    pi: number | null
    rank: number | null
  }[]
  median: number | null
  ranked: number | null
}

/** What the tooltip says about a season: the highlighted players' figures and the median. */
export function seasonDetails(
  view: HistoryView,
  response: GuildRaidHistory,
  index: number
): SeasonDetails | null {
  const season = view.seasons[index]
  if (!season) return null
  return {
    ...season,
    players: view.lines
      .filter(({ style }) => style !== "other" && style !== "median")
      .map(({ key, label: name, style, values }) => ({
        key,
        label: name,
        style,
        pi: values[index] ?? null,
        rank: view.seesRank
          ? (response.players.find((row) => row.player.playerId === key)?.cells[
              index
            ]?.rank ?? null)
          : null,
      }))
      .toReversed(),
    median: response.seasons[index]?.median ?? null,
    ranked: response.seasons[index]?.rankedPlayers ?? null,
  }
}
