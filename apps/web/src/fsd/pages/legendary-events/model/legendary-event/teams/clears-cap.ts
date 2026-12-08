/**
 * A unit's "Clears ~n" capped at the lane's roster potential (LE audit 4, N6): the per-unit figure
 * is on another scale than the lane's five-strongest-units potential, so on its own it could read
 * "Clears ~15" where the lane says the whole roster falls behind at battle 15. A cap of 0 or null
 * (no potential yet) leaves the figure as it is.
 */
export function cappedClears(
  depth: number | null,
  cap: number | null
): number | null {
  if (depth === null || cap === null || cap <= 0) return depth
  return Math.min(depth, cap)
}
