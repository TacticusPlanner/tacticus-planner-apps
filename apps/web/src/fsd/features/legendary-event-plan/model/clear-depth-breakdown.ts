import type { ClearEstimate } from "@/entities/legendary-event"

/** One row of the depth editor's breakdown (feedback Dec 10): battles already cleared, the ones
 *  the estimate clears safely, the likely ones (with the margin above the last), the at-best ones
 *  and how far short the next battle is. */
export type ClearDepthBreakdownRow =
  | { key: "cleared"; from: number; to: number }
  | { key: "safe"; from: number; to: number }
  | { key: "likely"; from: number; to: number; marginPct: number | null }
  | { key: "atBest"; from: number; to: number }
  | { key: "short"; battle: number; pct: number }

/**
 * The editor's breakdown: the battles the team has already cleared (1..cleared), then what the
 * estimate adds past them. A band that lies inside the cleared battles is left out; without an
 * estimate only the cleared row shows.
 */
export function clearDepthBreakdown(
  cleared: number,
  estimate: ClearEstimate | null,
  battleCount: number
): ClearDepthBreakdownRow[] {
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
