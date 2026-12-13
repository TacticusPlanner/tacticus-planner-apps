import { battleRuns, battlesLeft } from "@/entities/legendary-event"
import type { BattleRun, ClearEstimate } from "@/entities/legendary-event"

/** One row of the depth editor's breakdown (feedback Dec 10): battles already cleared, the ones
 *  the estimate clears safely, the likely ones (with the margin above the last), the at-best ones
 *  and how far short the next battle is. With battles cleared after a gap (REQ-300) a row also
 *  carries `runs`: the battles it names, which skip the cleared ones. */
export type ClearDepthBreakdownRow =
  | { key: "cleared"; from: number; to: number; runs?: BattleRun[] }
  | { key: "safe"; from: number; to: number; runs?: BattleRun[] }
  | {
      key: "likely"
      from: number
      to: number
      marginPct: number | null
      runs?: BattleRun[]
    }
  | { key: "atBest"; from: number; to: number; runs?: BattleRun[] }
  | { key: "short"; battle: number; pct: number }

/**
 * The editor's breakdown: the battles the team has already cleared (1..cleared), then what the
 * estimate adds past them. A band that lies inside the cleared battles is left out; without an
 * estimate only the cleared row shows.
 */
export function clearDepthBreakdown(
  cleared: number,
  estimate: ClearEstimate | null,
  battleCount: number,
  clearedAfterGap: readonly number[] = []
): ClearDepthBreakdownRow[] {
  const gap = clearedAfterGap.filter(
    (battle) => battle > cleared + 1 && battle <= battleCount
  )
  if (gap.length > 0)
    return gapBreakdown(
      Math.min(Math.max(cleared, 0), battleCount),
      gap,
      estimate,
      battleCount
    )
  const rows: ClearDepthBreakdownRow[] = []
  const done = Math.min(Math.max(cleared, 0), battleCount)
  if (done > 0) rows.push({ key: "cleared", from: 1, to: done })
  if (!estimate) return rows
  const depth = Math.min(estimate.depth, battleCount)
  const sure = Math.min(estimate.sureDepth, depth)
  const stretch = Math.min(Math.max(estimate.stretchDepth, depth), battleCount)
  if (sure > done) rows.push({ key: "safe", from: done + 1, to: sure })
  const likelyFrom = Math.max(sure, done) + 1
  if (likelyFrom <= depth)
    rows.push({
      key: "likely",
      from: likelyFrom,
      to: depth,
      marginPct: estimate.marginAbovePct,
    })
  const atBestFrom = Math.max(depth, done) + 1
  if (atBestFrom <= stretch)
    rows.push({ key: "atBest", from: atBestFrom, to: stretch })
  const next = depth + 1
  if (
    estimate.shortfallToNextPct !== null &&
    next <= battleCount &&
    next > done &&
    next > stretch
  )
    rows.push({ key: "short", battle: next, pct: estimate.shortfallToNextPct })
  return rows
}

/**
 * The breakdown when battles cleared after a gap split the ones left (REQ-300): the cleared row
 * lists every cleared battle, and each band names only the battles in it still to play, leaving
 * out a band with none.
 */
function gapBreakdown(
  cleared: number,
  clearedAfterGap: readonly number[],
  estimate: ClearEstimate | null,
  battleCount: number
): ClearDepthBreakdownRow[] {
  const prefix = Array.from({ length: cleared }, (_, index) => index + 1)
  const all = [...prefix, ...clearedAfterGap]
  const band = (from: number, to: number) => {
    const runs = battleRuns(battlesLeft(cleared, clearedAfterGap, to)).filter(
      (run) => run.to >= from
    )
    return runs.map((run) => ({ from: Math.max(run.from, from), to: run.to }))
  }
  const rows: ClearDepthBreakdownRow[] = [
    {
      key: "cleared",
      from: Math.min(...all),
      to: Math.max(...all),
      runs: battleRuns(all),
    },
  ]
  if (!estimate) return rows
  const depth = Math.min(estimate.depth, battleCount)
  const sure = Math.min(estimate.sureDepth, depth)
  const stretch = Math.min(Math.max(estimate.stretchDepth, depth), battleCount)
  const safe = band(1, sure)
  if (safe.length > 0) rows.push({ key: "safe", ...span(safe) })
  const likely = band(sure + 1, depth)
  if (likely.length > 0)
    rows.push({
      key: "likely",
      ...span(likely),
      // The margin is above the depth's battle, even when that one is already cleared.
      to: depth,
      marginPct: estimate.marginAbovePct,
    })
  const atBest = band(depth + 1, stretch)
  if (atBest.length > 0) rows.push({ key: "atBest", ...span(atBest) })
  const next = depth + 1
  if (
    estimate.shortfallToNextPct !== null &&
    next <= battleCount &&
    next > stretch &&
    next > cleared &&
    !clearedAfterGap.includes(next)
  )
    rows.push({ key: "short", battle: next, pct: estimate.shortfallToNextPct })
  return rows
}

/** A band's first and last battle, with its runs. */
function span(runs: BattleRun[]): {
  from: number
  to: number
  runs: BattleRun[]
} {
  return { from: runs[0]?.from ?? 0, to: runs.at(-1)?.to ?? 0, runs }
}
