import {
  battleRuns,
  battlesLeft,
  formatBattleRuns,
} from "@/entities/legendary-event"
import type { BattleRun } from "@/entities/legendary-event"

import type { TeamCardViewModel } from "./teams.view-model"

/** How a team's depth bar is coloured: `manual` for a depth the player set, `close` for an
 *  estimate within `CLOSE_TO_NEXT_PCT` of the next battle (a small upgrade may clear it), `room`
 *  for any other estimate, `none` without a depth. */
export type DepthTone = "manual" | "close" | "room" | "none"

/** An estimate this close to the next battle's threshold, in percent, reads as close to it. */
const CLOSE_TO_NEXT_PCT = 10

export interface DepthBar {
  /** Battles 1..cleared are already cleared in sync for every objective the team covers
   *  (≤ total): the range and the summary start after them (feedback Dec 10). */
  cleared: number
  /** Battles past the first gap that are cleared too (REQ-300), ascending and ≤ total: the range,
   *  the bar and the summary skip them. Empty when the cleared battles have no gap. */
  clearedAfterGap: readonly number[]
  /** Battles 1..filled are inside the depth; 0 when the team clears none or has no depth. */
  filled: number
  /** Battles 1..sure clear for sure (≤ filled); equals `filled` for a manual depth. */
  sure: number
  /** Battles filled+1..stretch are a stretch (≥ filled); equals `filled` for a manual depth. */
  stretch: number
  total: number
  tone: DepthTone
}

/** The depth bar of a team card: its displayed depth over the lane's battles, toned by where the
 *  depth comes from and, for an estimate, how close the next battle is, with the estimate's sure
 *  and stretch depths around it and the battles the team has already cleared. */
export function teamDepthBar(
  card: Pick<
    TeamCardViewModel,
    "displayedDepth" | "expectedBattleClears" | "estimate"
  > & { clearedBattles?: number; clearedAfterGap?: readonly number[] },
  total: number
): DepthBar {
  const depth = card.displayedDepth
  const clamp = (value: number) => Math.min(Math.max(value, 0), total)
  const cleared = clamp(card.clearedBattles ?? 0)
  const clearedAfterGap = (card.clearedAfterGap ?? []).filter(
    (battle) => battle > cleared + 1 && battle <= total
  )
  if (depth === null)
    return {
      cleared,
      clearedAfterGap,
      filled: 0,
      sure: 0,
      stretch: 0,
      total,
      tone: "none",
    }
  const filled = clamp(depth)
  if (card.expectedBattleClears !== null)
    return {
      cleared,
      clearedAfterGap,
      filled,
      sure: filled,
      stretch: filled,
      total,
      tone: "manual",
    }
  const shortfall = card.estimate?.shortfallToNextPct
  const tone =
    shortfall !== null &&
    shortfall !== undefined &&
    shortfall <= CLOSE_TO_NEXT_PCT
      ? "close"
      : "room"
  const sure = Math.min(clamp(card.estimate?.sureDepth ?? filled), filled)
  const stretch = Math.max(clamp(card.estimate?.stretchDepth ?? filled), filled)
  return { cleared, clearedAfterGap, filled, sure, stretch, total, tone }
}

/** Whether the bar counts battle `battle` (1-based) as already cleared. */
function isCleared(bar: DepthBar, battle: number): boolean {
  return battle <= bar.cleared || bar.clearedAfterGap.includes(battle)
}

/** The card's range pill (feedback Dec 10): the battles still to play, starting after the ones
 *  already cleared ("8–14", or "14" for one), `list` when battles cleared after a gap split them
 *  ("4, 12", REQ-300), `done` once the depth is all cleared, `none` when the team can't clear
 *  battle 1 and `unset` without a depth. */
export type DepthRange =
  | { kind: "unset" }
  | { kind: "none" }
  | { kind: "done"; cleared: number }
  | { kind: "range"; from: number; to: number }
  | { kind: "list"; runs: BattleRun[] }

export function depthRange(bar: DepthBar): DepthRange {
  if (bar.tone === "none") return { kind: "unset" }
  if (bar.filled === 0 && bar.cleared === 0) return { kind: "none" }
  const runs = battleRuns(
    battlesLeft(bar.cleared, bar.clearedAfterGap, bar.filled)
  )
  const [only] = runs
  if (!only) return { kind: "done", cleared: bar.cleared }
  if (runs.length === 1) return { kind: "range", from: only.from, to: only.to }
  return { kind: "list", runs }
}

/** One clause of the card's summary line under the bar, as a `teams.depthBar.summary.*` key and
 *  its values. */
export type DepthSummaryClause =
  | { key: "clearedOne"; values: Record<string, never> }
  | { key: "cleared"; values: { to: number } }
  | { key: "clearedList"; values: { battles: string; count: number } }
  | { key: "unset"; values: Record<string, never> }
  | { key: "cannotClear"; values: Record<string, never> }
  | { key: "manual"; values: { depth: number } }
  | { key: "clears"; values: { depth: number } }
  | { key: "sure"; values: { sure: number } }
  | { key: "sureList"; values: { battles: string; count: number } }
  | { key: "likely"; values: { battle: number } }
  | { key: "likelyRange"; values: { from: number; to: number } }
  | { key: "likelyList"; values: { battles: string; count: number } }
  | { key: "stretch"; values: { stretch: number } }
  | { key: "close"; values: { battle: number } }

/**
 * The card's one summary line (feedback Dec 10: "1–7 cleared · safe to 12 · 13–14 likely"): the
 * battles already cleared, then what the depth adds past them. A manual depth says it is the
 * player's; an estimate gives its bands, leaving out a band that adds nothing or lies inside the
 * cleared battles, and says when the next battle is close.
 */
export function depthSummaryClauses(bar: DepthBar): DepthSummaryClause[] {
  return bar.clearedAfterGap.length > 0
    ? gapSummaryClauses(bar)
    : prefixSummaryClauses(bar)
}

/** The summary line when the cleared battles are 1..cleared with no gap after them. */
function prefixSummaryClauses(bar: DepthBar): DepthSummaryClause[] {
  const clauses: DepthSummaryClause[] = []
  const { cleared, filled, sure, stretch } = bar
  if (cleared === 1) clauses.push({ key: "clearedOne", values: {} })
  else if (cleared > 1)
    clauses.push({ key: "cleared", values: { to: cleared } })
  if (bar.tone === "none") {
    clauses.push({ key: "unset", values: {} })
    return clauses
  }
  if (filled === 0) {
    if (cleared === 0) clauses.push({ key: "cannotClear", values: {} })
    return clauses
  }
  if (bar.tone === "manual") {
    if (filled > cleared)
      clauses.push({ key: "manual", values: { depth: filled } })
    return clauses
  }
  if (sure === filled && stretch === filled) {
    if (filled > cleared)
      clauses.push({ key: "clears", values: { depth: filled } })
  } else {
    if (sure > cleared) clauses.push({ key: "sure", values: { sure } })
    const likelyFrom = Math.max(sure, cleared) + 1
    if (likelyFrom === filled)
      clauses.push({ key: "likely", values: { battle: filled } })
    else if (likelyFrom < filled)
      clauses.push({
        key: "likelyRange",
        values: { from: likelyFrom, to: filled },
      })
    if (stretch > Math.max(filled, cleared))
      clauses.push({ key: "stretch", values: { stretch } })
  }
  if (bar.tone === "close" && filled < bar.total)
    clauses.push({ key: "close", values: { battle: filled + 1 } })
  return clauses
}

/**
 * The summary line when battles cleared after a gap split the ones left (REQ-300: "1–3, 5–11
 * cleared · 4 safe · 12 likely"): the cleared battles as runs, then each band names only the
 * battles in it still to play, leaving out a band with none.
 */
function gapSummaryClauses(bar: DepthBar): DepthSummaryClause[] {
  const { cleared, clearedAfterGap, filled } = bar
  const prefix = Array.from({ length: cleared }, (_, index) => index + 1)
  const clauses: DepthSummaryClause[] = [
    {
      key: "clearedList",
      values: battleList([...prefix, ...clearedAfterGap]),
    },
  ]
  if (bar.tone === "none") {
    clauses.push({ key: "unset", values: {} })
    return clauses
  }
  if (filled === 0) {
    if (cleared === 0) clauses.push({ key: "cannotClear", values: {} })
    return clauses
  }
  clauses.push(...gapDepthClauses(bar))
  if (bar.tone === "close" && filled < bar.total && !isCleared(bar, filled + 1))
    clauses.push({ key: "close", values: { battle: filled + 1 } })
  return clauses
}

/** Battles written as runs for a `*List` clause, with their count for plurals. */
function battleList(battles: readonly number[]): {
  battles: string
  count: number
} {
  return {
    battles: formatBattleRuns(battleRuns(battles)),
    count: battles.length,
  }
}

/** What a depth adds past gapped cleared battles: the manual depth or the estimate's bands, each
 *  only when it holds a battle still to play. */
function gapDepthClauses(bar: DepthBar): DepthSummaryClause[] {
  const { cleared, clearedAfterGap, filled, sure, stretch } = bar
  const left = (to: number) => battlesLeft(cleared, clearedAfterGap, to)
  const inDepth = left(filled)
  if (bar.tone === "manual")
    return inDepth.length > 0
      ? [{ key: "manual", values: { depth: filled } }]
      : []
  if (sure === filled && stretch === filled)
    return inDepth.length > 0
      ? [{ key: "clears", values: { depth: filled } }]
      : []
  const clauses: DepthSummaryClause[] = []
  const sureLeft = left(sure)
  if (sureLeft.length > 0)
    clauses.push({ key: "sureList", values: battleList(sureLeft) })
  const likelyLeft = inDepth.filter((battle) => battle > sure)
  if (likelyLeft.length > 0)
    clauses.push({ key: "likelyList", values: battleList(likelyLeft) })
  if (left(stretch).some((battle) => battle > filled))
    clauses.push({ key: "stretch", values: { stretch } })
  return clauses
}

/** What one battle segment of the depth bar stands for: already `cleared`, inside the depth
 *  (`sure`, then `likely` for an estimate's close battles), a `stretch` past it, or `open`. */
export type DepthSegmentBand =
  "cleared" | "sure" | "likely" | "stretch" | "open"

export function depthSegmentBand(
  bar: DepthBar,
  index: number
): DepthSegmentBand {
  if (isCleared(bar, index + 1)) return "cleared"
  if (index < bar.sure) return "sure"
  if (index < bar.filled) return "likely"
  if (index < bar.stretch) return "stretch"
  return "open"
}

/** The hover hint of one battle segment, as a `teams.depthBar.segment.*` key: what the bar says
 *  about that battle (feedback Dec 10: the bar had no hover on desktop). */
export type DepthSegmentHint =
  | "cleared"
  | "manual"
  | "clears"
  | "sure"
  | "likely"
  | "stretch"
  | "close"
  | "open"
  | "unset"

export function depthSegmentHint(
  bar: DepthBar,
  index: number
): DepthSegmentHint {
  const band = depthSegmentBand(bar, index)
  if (band === "open" && bar.tone === "none") return "unset"
  if (band === "sure") {
    if (bar.tone === "manual") return "manual"
    return bar.sure === bar.filled && bar.stretch === bar.filled
      ? "clears"
      : "sure"
  }
  if (
    band === "open" &&
    bar.tone === "close" &&
    index === bar.filled &&
    bar.filled > 0
  )
    return "close"
  return band
}

/** What leads a summary clause (feedback Dec 10, option C): the swatch of the bar band it
 *  describes, the warning icon for a close next battle, or nothing. */
export type DepthClauseMarker = DepthSegmentBand | "close" | null

export function depthClauseMarker(
  key: DepthSummaryClause["key"]
): DepthClauseMarker {
  switch (key) {
    case "clearedOne":
    case "cleared":
    case "clearedList": {
      return "cleared"
    }
    case "manual":
    case "clears":
    case "sure":
    case "sureList": {
      return "sure"
    }
    case "likely":
    case "likelyRange":
    case "likelyList": {
      return "likely"
    }
    case "stretch": {
      return "stretch"
    }
    case "close": {
      return "close"
    }
    default: {
      return null
    }
  }
}
