import type {
  Band,
  GuildRaidTokens,
  GuildRaidTokensRow,
  GuildRaidTokensSeason,
} from "@/entities/guild-raid/performance"
import type { GuildRaidTokens as GuildTokensSettings } from "@/entities/guild-raid/setting"
import type { GuildRaidTokensView } from "@/entities/planning-setting"

/** The colour bands: green at `fullSpendAt` or more, amber from `warnBelow`, red under it. */
export type TokenBands = { fullSpendAt: number; warnBelow: number }

export type TokensColourBy = GuildRaidTokensView["colourBy"]

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Where a season with known dates stands at `now`: `m` play days from `startsAt` to `endsAt`, and `n`, today's play
 * day (1…m). Null without dates, or once the season is over. Tokens and Your overview share it.
 */
export function seasonDay(
  season: { startsAt: string | null; endsAt: string | null },
  now: number
): { n: number; m: number } | null {
  if (season.startsAt === null || season.endsAt === null) return null
  const start = Date.parse(season.startsAt)
  const end = Date.parse(season.endsAt)
  if (!Number.isFinite(start) || !Number.isFinite(end) || now >= end) {
    return null
  }
  const m = Math.round((end - start) / DAY_MS)
  if (m < 1) return null
  const n = Math.min(m, Math.max(1, Math.floor((now - start) / DAY_MS) + 1))
  return { n, m }
}

/**
 * The bands a viewer colours by: their own when the guild allows personal bands and both are set, else the guild's.
 * `own` says which.
 */
export function effectiveTokenBands(
  guild: Pick<
    GuildTokensSettings,
    "fullSpendAt" | "warnBelow" | "allowPersonalBands"
  >,
  view: GuildRaidTokensView
): TokenBands & { own: boolean } {
  if (
    guild.allowPersonalBands &&
    view.fullSpendAt !== null &&
    view.warnBelow !== null
  ) {
    return {
      fullSpendAt: view.fullSpendAt,
      warnBelow: view.warnBelow,
      own: true,
    }
  }
  return {
    fullSpendAt: guild.fullSpendAt,
    warnBelow: guild.warnBelow,
    own: false,
  }
}

/** `bands` within a season of `max` tokens: Full spend at never past it, Warn below never past Full spend at. */
function clampBands(bands: TokenBands, max: number): TokenBands {
  const fullSpendAt = Math.max(0, Math.min(bands.fullSpendAt, max))
  return {
    fullSpendAt,
    warnBelow: Math.max(0, Math.min(bands.warnBelow, fullSpendAt)),
  }
}

/** The band of `value`: green at Full spend at or more, amber from Warn below, red under it. */
export function bandOf(value: number, bands: TokenBands): Band {
  if (value >= bands.fullSpendAt) return "above"
  if (value >= bands.warnBelow) return "around"
  return "below"
}

/** The live season's day count, when its dates and days of tokens are known and it is not over. */
type LiveDay = {
  /** Today's play day, 1…m. */
  n: number
  /** The season's play days. */
  m: number
  /** The days of tokens made so far: the play days plus the break day before the season. */
  d: number
  /** The season's days of tokens. */
  t: number
}

export type TokensColumn = {
  season: number
  final: boolean
  live: boolean
  tokensPerSeason: number
  /** The live column's day count; null for a final season, or a live one without dates. */
  day: LiveDay | null
  /** The bands this column is coloured by: clamped to the season, pro-rated on the live day. */
  bands: TokenBands
}

/** A cell's colour: a band (Thresholds), a point on the red-to-green ramp (Gradient, 0…1), or none. */
export type TokensTone =
  { kind: "band"; band: Band } | { kind: "ramp"; at: number } | null

export type TokensCellView = {
  /** Null for an empty cell: no hit recorded. */
  value: number | null
  tone: TokensTone
}

export type TokensRowView = {
  key: string
  player: GuildRaidTokensRow["player"]
  tokens: TokensCellView[]
  bombs: TokensCellView[]
  avgTokens: TokensCellView
  avgBombs: TokensCellView
}

export type TokensGuildRow = {
  tokens: (number | null)[]
  bombs: (number | null)[]
  avgTokens: number | null
  avgBombs: number | null
}

/** One legend entry: a band with its range, the ramp, or the hatch. */
export type TokensLegendEntry =
  | { kind: "band"; band: Band; from: number; to: number | null }
  | { kind: "ramp" }
  | { kind: "hatch" }

/** Tokens or bombs: which of a row's values a column shows and a sort compares. */
export type TokensMetric = "tokens" | "bombs"

/**
 * The tables' sort: by label, or by a column's `metric` (the table whose header was pressed), highest or lowest first.
 * A column is the average or a season by its number, so the sort stays on it when older seasons add columns.
 */
export type TokensSort =
  | { by: "label" }
  | { by: "avg" | number; direction: "desc" | "asc"; metric: TokensMetric }

export type TokensView = {
  columns: TokensColumn[]
  rows: TokensRowView[]
  guild: TokensGuildRow
  legend: TokensLegendEntry[]
  /** The newest season's tokens: the steppers' top and the card's "Out of N per season". */
  maxTokens: number
  /** Whether every season shares one `tokensPerSeason`, so one "Out of N" note fits them all. */
  sameTokensPerSeason: boolean
  /** The newest season's bands, clamped: the steppers' values, the Avg column's colour and the legend. */
  bands: TokenBands
}

function liveDayOf(season: GuildRaidTokensSeason, now: number): LiveDay | null {
  const day = seasonDay(season, now)
  if (day === null || season.tokenDays === null) return null
  return { ...day, d: day.n + (season.tokenDays - day.m), t: season.tokenDays }
}

/** The bands pro-rated to the tokens made by day `d` of `t`. */
function proRated(bands: TokenBands, day: LiveDay): TokenBands {
  return {
    fullSpendAt: Math.round((bands.fullSpendAt * day.d) / day.t),
    warnBelow: Math.round((bands.warnBelow * day.d) / day.t),
  }
}

/** Each value's place on its column's ramp, lowest 0 to highest 1; every value 1 when they are equal. */
function ramp(values: readonly (number | null)[]): (number | null)[] {
  const present = values.filter((value): value is number => value !== null)
  if (present.length === 0) return values.map(() => null)
  const low = Math.min(...present)
  const high = Math.max(...present)
  return values.map((value) =>
    value === null ? null : high === low ? 1 : (value - low) / (high - low)
  )
}

function tone(
  colourBy: TokensColourBy,
  value: number | null,
  bands: TokenBands,
  rampAt: number | null
): TokensTone {
  if (value === null) return null
  if (colourBy === "Gradient") {
    return rampAt === null ? null : { kind: "ramp", at: rampAt }
  }
  return { kind: "band", band: bandOf(value, bands) }
}

/**
 * The Tokens page's view of the tokens read (spec: guild-performance-tokens): its columns, each row's coloured
 * cells, the guild row and the legend. `bands` are the viewer's effective bands; `now` decides the live season's day.
 */
export function tokensView(
  response: GuildRaidTokens,
  bands: TokenBands,
  colourBy: TokensColourBy,
  now: number
): TokensView {
  const newest = response.seasons.at(-1)
  const maxTokens = newest?.tokensPerSeason ?? 0
  const liveIndex = response.seasons.findLastIndex((season) => !season.final)
  const columns = response.seasons.map((season, index): TokensColumn => {
    const live = index === liveIndex
    const day = live ? liveDayOf(season, now) : null
    const clamped = clampBands(bands, season.tokensPerSeason)
    return {
      season: season.season,
      final: season.final,
      live,
      tokensPerSeason: season.tokensPerSeason,
      day,
      bands: day === null ? clamped : proRated(clamped, day),
    }
  })
  const newestBands = clampBands(bands, maxTokens)
  // Former players are left out; the guild row still counts them, as they spent in those seasons.
  const players = response.players.filter((row) => !row.player.isFormer)

  const tokenRamps = columns.map((_, index) =>
    ramp(players.map((row) => row.cells[index]?.tokens ?? null))
  )
  const avgRamp = ramp(players.map((row) => row.averageTokens))

  const rows = players.map((row, rowIndex): TokensRowView => {
    const tokens = columns.map((column, index) => {
      const value = row.cells[index]?.tokens ?? null
      return {
        value,
        tone: tone(
          colourBy,
          value,
          column.bands,
          tokenRamps[index]?.[rowIndex] ?? null
        ),
      }
    })
    return {
      key: row.player.playerId,
      player: row.player,
      tokens,
      bombs: columns.map((_, index) => ({
        value: row.cells[index]?.bombs ?? null,
        tone: null,
      })),
      avgTokens: {
        value: row.averageTokens,
        tone: tone(
          colourBy,
          row.averageTokens,
          newestBands,
          avgRamp[rowIndex] ?? null
        ),
      },
      avgBombs: { value: row.averageBombs, tone: null },
    }
  })

  const legend: TokensLegendEntry[] =
    colourBy === "Gradient"
      ? [{ kind: "ramp" }]
      : [
          {
            kind: "band",
            band: "above",
            from: newestBands.fullSpendAt,
            to: null,
          },
          ...(newestBands.warnBelow < newestBands.fullSpendAt
            ? [
                {
                  kind: "band" as const,
                  band: "around" as const,
                  from: newestBands.warnBelow,
                  to: newestBands.fullSpendAt - 1,
                },
              ]
            : []),
          {
            kind: "band",
            band: "below",
            from: 0,
            to: newestBands.warnBelow,
          },
        ]

  return {
    columns,
    rows: sortTokensRows(rows, { by: "label" }, columns),
    guild: {
      tokens: response.guild.cells.map((cell) => cell.tokens),
      bombs: response.guild.cells.map((cell) => cell.bombs),
      avgTokens: response.guild.averageTokens,
      avgBombs: response.guild.averageBombs,
    },
    legend: [...legend, { kind: "hatch" }],
    maxTokens,
    sameTokensPerSeason: columns.every(
      (column) => column.tokensPerSeason === maxTokens
    ),
    bands: newestBands,
  }
}

const byLabel = (a: TokensRowView, b: TokensRowView) => {
  const left = a.player.label
  const right = b.player.label
  if (left === null || right === null) {
    return left === right ? 0 : left === null ? 1 : -1
  }
  return left.localeCompare(right, undefined, { sensitivity: "base" })
}

/**
 * `rows` in `sort`'s order. A column sort puts empty cells last either way, and breaks ties by label; a season no
 * longer among `columns` sorts by label.
 */
export function sortTokensRows(
  rows: readonly TokensRowView[],
  sort: TokensSort,
  columns: readonly TokensColumn[]
): TokensRowView[] {
  if (sort.by === "label") return rows.toSorted(byLabel)
  const by = sort.by
  const index = columns.findIndex((column) => column.season === by)
  if (by !== "avg" && index === -1) return rows.toSorted(byLabel)
  const valueOf = (row: TokensRowView) =>
    by === "avg"
      ? (sort.metric === "tokens" ? row.avgTokens : row.avgBombs).value
      : (row[sort.metric][index]?.value ?? null)
  const sign = sort.direction === "desc" ? -1 : 1
  return rows.toSorted((a, b) => {
    const left = valueOf(a)
    const right = valueOf(b)
    if (left === null || right === null) {
      return left === right ? byLabel(a, b) : left === null ? 1 : -1
    }
    return left === right ? byLabel(a, b) : sign * (left - right)
  })
}

/** A season column of the tables: a stored season with its index in `columns`, or one still loading. */
export type TokensSlot =
  | { kind: "stored"; season: number; column: TokensColumn; index: number }
  | { kind: "pending"; season: number }

/** The stored and still-loading seasons as columns, oldest first: a loading season sits where its number puts it. */
export function tokensSlots(
  columns: readonly TokensColumn[],
  pending: readonly number[]
): TokensSlot[] {
  return [
    ...columns.map((column, index): TokensSlot => ({
      kind: "stored",
      season: column.season,
      column,
      index,
    })),
    ...pending
      .filter((season) => columns.every((column) => column.season !== season))
      .map((season): TokensSlot => ({ kind: "pending", season })),
  ].toSorted((a, b) => a.season - b.season)
}

/** The next sort after pressing a column's header: highest first, then lowest first. */
export function nextTokensSort(
  sort: TokensSort,
  column: "avg" | number,
  metric: TokensMetric
): TokensSort {
  return sort.by === column &&
    sort.metric === metric &&
    sort.direction === "desc"
    ? { by: column, direction: "asc", metric }
    : { by: column, direction: "desc", metric }
}
