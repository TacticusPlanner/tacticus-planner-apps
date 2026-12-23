import type {
  GuildRaidReadinessBucket,
  GuildRaidReadinessRow,
  GuildRaidReadinessTotals,
  RaidAccessFlags,
} from "@/entities/guild-raid/performance"
import { numberFormat } from "@/shared/lib"

import { totalBombDamage } from "./kill-chance"

/**
 * What the caller's level shows of a readiness estimate. The API sends no more than that, but figures from before the
 * level was lowered stay cached until the next read.
 */
export function readinessFor<
  T extends {
    rows: GuildRaidReadinessRow[]
    totals: GuildRaidReadinessTotals | null
  },
>(
  live: T,
  flags: Pick<RaidAccessFlags, "seesOthers" | "seesTotals" | "seesOwnHits">
): T {
  return {
    ...live,
    totals: flags.seesTotals ? live.totals : null,
    rows: live.rows.filter(
      ({ player }) => flags.seesOthers || (flags.seesOwnHits && player.isCaller)
    ),
  }
}

type BombSum = ReturnType<typeof totalBombDamage>

/** When a bucket's next unit arrives, "full" at its maximum, or unknown. */
export type ReadinessCountdown =
  { kind: "in"; targetMs: number } | { kind: "full" } | { kind: "unknown" }

export type ReadinessTokens = {
  current: number
  /** Above `current` while the player's hits leave a range. */
  atMost: number
  max: number
  capped: boolean
  next: ReadinessCountdown
}

type ReadinessBomb = { ready: boolean; next: ReadinessCountdown }

export type ReadinessBurned = { least: number; most: number }

type ReadinessRowView = {
  key: string
  player: GuildRaidReadinessRow["player"]
  state: GuildRaidReadinessRow["state"]
  /** Null, like the bomb, without figures to show: a guildmate who opted out, or neither a sync nor hits. */
  tokens: ReadinessTokens | null
  bomb: ReadinessBomb | null
  /** Tokens missed at the maximum this season; null while nobody can tell. */
  burned: ReadinessBurned | null
  /** The caller's own figures while they share nothing: only they get them. */
  onlyYouSee: boolean
  syncedAtMs: number | null
  compIds: readonly string[]
}

export type { ReadinessRowView }

export type ReadinessTiles = {
  tokens: {
    held: number
    heldAtMost: number
    slots: number
    shared: number
    notShared: number
    noData: number
  }
  bombs: {
    ready: number
    players: number
    /** Ready ones of players nobody has seen use a bomb. */
    assumed: number
    /** What the ready ones do together; null while nobody can tell what a bomb does. */
    damage: BombSum | null
    /** Those of the players who usually attack at this hour. */
    active: {
      ready: number
      fromMs: number
      toMs: number
      damage: BombSum | null
    }
  }
  capped: {
    count: number
    /** The capped players the caller sees; empty below Whole guild. */
    names: string[]
    /** What the guild burned in `season`. */
    burned: (ReadinessBurned & { season: number }) | null
  }
}

/** "2", or "1–2" while only a range is known. */
export function countText(least: number, most: number, locale: string) {
  const format = numberFormat(locale)
  return most > least
    ? `${format.format(least)}–${format.format(most)}`
    : format.format(least)
}

/** "3.7", or "2.1–3.7" while only a range is known. */
export function burnedText(
  { least, most }: ReadinessBurned,
  locale: string,
  digits: number
) {
  const format = numberFormat(locale, { maximumFractionDigits: digits })
  const [from, to] = [format.format(least), format.format(most)]
  return from === to ? from : `${from}–${to}`
}

const countdown = (bucket: GuildRaidReadinessBucket): ReadinessCountdown =>
  bucket.current >= bucket.max
    ? { kind: "full" }
    : bucket.nextAt === null
      ? { kind: "unknown" }
      : { kind: "in", targetMs: Date.parse(bucket.nextAt) }

const tokensOf = (bucket: GuildRaidReadinessBucket): ReadinessTokens => ({
  current: bucket.current,
  atMost: bucket.atMost,
  max: bucket.max,
  capped: bucket.current >= bucket.max,
  next: countdown(bucket),
})

const bombOf = (bucket: GuildRaidReadinessBucket): ReadinessBomb => ({
  ready: bucket.current > 0,
  next: countdown(bucket),
})

export function readinessRow(row: GuildRaidReadinessRow): ReadinessRowView {
  return {
    key: row.player.playerId,
    player: row.player,
    state: row.state,
    tokens: row.tokens && tokensOf(row.tokens),
    bomb: row.bomb && bombOf(row.bomb),
    burned: row.burned,
    onlyYouSee:
      row.player.isCaller &&
      row.state === "NotShared" &&
      (row.tokens !== null || row.bomb !== null),
    syncedAtMs: row.syncedAt === null ? null : Date.parse(row.syncedAt),
    compIds: row.compIds,
  }
}

/** The tiles, from the estimate's totals. `seesOthers` names the capped players. */
export function readinessTiles(
  totals: GuildRaidReadinessTotals,
  rows: readonly ReadinessRowView[],
  seesOthers: boolean
): ReadinessTiles {
  const damageOf = (bombs: number) =>
    totals.bombDamage && bombs > 0
      ? totalBombDamage(bombs, totals.bombDamage)
      : null
  return {
    tokens: {
      held: totals.tokensHeld,
      heldAtMost: totals.tokensHeldAtMost,
      slots: totals.tokenSlots,
      shared: totals.tokenSlotsShared,
      notShared: totals.tokenSlotsNotShared,
      noData: totals.tokenSlotsNoData,
    },
    bombs: {
      ready: totals.bombsReady,
      players: totals.bombPlayers,
      assumed: totals.bombsAssumed,
      damage: damageOf(totals.bombsReady),
      active: {
        ready: totals.activeNow.bombsReady,
        fromMs: Date.parse(totals.activeNow.from),
        toMs: Date.parse(totals.activeNow.to),
        damage: damageOf(totals.activeNow.bombsReady),
      },
    },
    capped: {
      count: totals.cappedPlayers,
      names: seesOthers
        ? sortReadiness(rows)
            .filter((row) => row.state === "Shared" && isCapped(row))
            .map((row) => row.player.label ?? "")
        : [],
      burned: totals.burned,
    },
  }
}

export const READINESS_COLUMNS = [
  "player",
  "tokens",
  "nextToken",
  "burned",
  "bomb",
  "bombReady",
] as const
export type ReadinessColumn = (typeof READINESS_COLUMNS)[number]
export type ReadinessSort = {
  by: ReadinessColumn
  direction: "asc" | "desc"
} | null

/** The direction a column's first press sorts in: names A to Z, the fullest first, the soonest first. */
const FIRST_DIRECTION: Record<ReadinessColumn, "asc" | "desc"> = {
  player: "asc",
  tokens: "desc",
  nextToken: "asc",
  burned: "desc",
  bomb: "desc",
  bombReady: "asc",
}

/** A header press: the column's own direction, then the other, then back to the default order. */
export function nextReadinessSort(
  sort: ReadinessSort,
  by: ReadinessColumn
): ReadinessSort {
  const first = FIRST_DIRECTION[by]
  if (sort?.by !== by) return { by, direction: first }
  if (sort.direction !== first) return null
  return { by, direction: first === "asc" ? "desc" : "asc" }
}

const STATE_ORDER = { Shared: 0, NotShared: 1, NoData: 2 } as const

const isCapped = (row: ReadinessRowView) => row.tokens?.capped ?? false

/** Milliseconds until the next arrival for sorting: nothing left to wait for is soonest, unknown is last. */
const dueAt = (next: ReadinessCountdown | undefined) =>
  next?.kind === "in" ? next.targetMs : next?.kind === "full" ? 0 : Infinity

const compare = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1)

const byLabel = (a: ReadinessRowView, b: ReadinessRowView) =>
  (a.player.label ?? "").localeCompare(b.player.label ?? "")

const COMPARE: Record<
  ReadinessColumn,
  (a: ReadinessRowView, b: ReadinessRowView) => number
> = {
  player: byLabel,
  tokens: (a, b) =>
    [
      compare(a.tokens?.current ?? 0, b.tokens?.current ?? 0),
      compare(a.tokens?.atMost ?? 0, b.tokens?.atMost ?? 0),
    ].find((order) => order !== 0) ?? 0,
  nextToken: (a, b) => compare(dueAt(a.tokens?.next), dueAt(b.tokens?.next)),
  burned: (a, b) =>
    [
      compare(a.burned?.least ?? 0, b.burned?.least ?? 0),
      compare(a.burned?.most ?? 0, b.burned?.most ?? 0),
    ].find((order) => order !== 0) ?? 0,
  bomb: (a, b) =>
    compare(Number(a.bomb?.ready ?? 0), Number(b.bomb?.ready ?? 0)),
  bombReady: (a, b) => compare(dueAt(a.bomb?.next), dueAt(b.bomb?.next)),
}

const byDefault = (a: ReadinessRowView, b: ReadinessRowView) =>
  [
    compare(Number(isCapped(b)), Number(isCapped(a))),
    COMPARE.tokens(b, a),
    COMPARE.nextToken(a, b),
  ].find((order) => order !== 0) ?? byLabel(a, b)

/**
 * The roster's order: capped players first, then most tokens, then the soonest next token, then label; or the
 * pressed column, with that order inside equal values. Players who don't share, then those without data, go last.
 */
export function sortReadiness(
  rows: readonly ReadinessRowView[],
  sort: ReadinessSort = null
): ReadinessRowView[] {
  return rows.toSorted((a, b) => {
    const state = STATE_ORDER[a.state] - STATE_ORDER[b.state]
    if (state !== 0) return state
    if (sort) {
      const order = COMPARE[sort.by](a, b)
      if (order !== 0) return sort.direction === "asc" ? order : -order
    }
    return byDefault(a, b)
  })
}

/** The comps at least one row has used, in the catalog's order; one the catalog doesn't know goes last. */
export function usedComps(
  rows: readonly Pick<ReadinessRowView, "compIds">[],
  catalog: readonly string[]
): string[] {
  const used = new Set(rows.flatMap((row) => row.compIds))
  const known = catalog.filter((id) => used.has(id))
  return [
    ...known,
    ...[...used]
      .filter((id) => !known.includes(id))
      .toSorted((a, b) => a.localeCompare(b)),
  ]
}
