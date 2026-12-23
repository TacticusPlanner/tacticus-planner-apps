import type {
  GuildRaidReadiness,
  GuildRaidReadinessBucket,
  GuildRaidReadinessRow,
  GuildRaidReadinessTotals,
} from "../api/guild-raid-performance.api"

export type AdvancedReadiness = {
  /** The estimate's "now": the response's `asOf` plus the elapsed time, never the device's clock. */
  nowMs: number
  rows: GuildRaidReadinessRow[]
  totals: GuildRaidReadinessTotals | null
}

/**
 * `bucket` at `nowMs`: everything due by then added, the next one started, and none left at the maximum. A count only
 * known to a range has no next time and waits for the next read.
 */
function advanceBucket(
  bucket: GuildRaidReadinessBucket,
  nowMs: number
): GuildRaidReadinessBucket {
  if (bucket.nextAt === null || bucket.current >= bucket.max) return bucket
  const first = Date.parse(bucket.nextAt)
  if (nowMs < first) return bucket
  const stepMs = bucket.regenSeconds * 1000
  const missing = bucket.max - bucket.current
  // Without a regeneration step only the one with a known time arrives.
  const due = stepMs > 0 ? 1 + Math.floor((nowMs - first) / stepMs) : 1
  if (due >= missing) {
    return { ...bucket, current: bucket.max, atMost: bucket.max, nextAt: null }
  }
  return {
    ...bucket,
    current: bucket.current + due,
    atMost: bucket.current + due,
    nextAt: stepMs > 0 ? new Date(first + due * stepMs).toISOString() : null,
  }
}

const isCapped = (bucket: GuildRaidReadinessBucket | null) =>
  bucket !== null && bucket.current >= bucket.max
const isReady = (bucket: GuildRaidReadinessBucket | null) =>
  bucket !== null && bucket.current > 0

/**
 * The readiness response `elapsedMs` after it arrived (spec: guild-performance-readiness, "Countdowns run live and
 * carry on the estimate"). The totals change by what the visible rows gained: below Whole guild they include
 * rows the caller can't see, which only the next read brings up to date.
 */
export function advanceReadiness(
  response: GuildRaidReadiness,
  elapsedMs: number
): AdvancedReadiness {
  const nowMs = Date.parse(response.asOf) + Math.max(0, elapsedMs)
  const totals = response.totals === null ? null : { ...response.totals }
  const rows = response.players.map((row) => {
    const tokens = row.tokens && advanceBucket(row.tokens, nowMs)
    const bomb = row.bomb && advanceBucket(row.bomb, nowMs)
    // An opted-out caller's own row has figures but counts in no tile.
    if (totals && row.state !== "NotShared") {
      totals.tokensHeld += (tokens?.current ?? 0) - (row.tokens?.current ?? 0)
      totals.tokensHeldAtMost +=
        (tokens?.atMost ?? 0) - (row.tokens?.atMost ?? 0)
      totals.cappedPlayers +=
        Number(isCapped(tokens)) - Number(isCapped(row.tokens))
      totals.bombsReady += Number(isReady(bomb)) - Number(isReady(row.bomb))
    }
    return { ...row, tokens, bomb }
  })
  return { nowMs, rows, totals }
}
