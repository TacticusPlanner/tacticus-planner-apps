/**
 * Gridline values for a bar chart from 0 to `scale`: the round step (1, 2, 2.5 or 5 × a power of ten)
 * giving closest to `target` lines, every multiple of it above 0 and up to the scale.
 */
export function chartTicks(scale: number, target = 4): number[] {
  if (!(scale > 0) || !Number.isFinite(scale)) return []
  const rough = scale / target
  const power = 10 ** Math.floor(Math.log10(rough))
  // The round step whose number of lines is closest to the target.
  const step = [1, 2, 2.5, 5, 10]
    .map((m) => m * power)
    .reduce((best, s) =>
      Math.abs(scale / s - target) < Math.abs(scale / best - target) ? s : best
    )
  const ticks: number[] = []
  // Rounded to the step's precision so 0.1 + 0.2 lands on 0.3.
  for (let i = 1; i * step <= scale * (1 + 1e-9); i += 1) {
    ticks.push(Number((i * step).toPrecision(12)))
  }
  return ticks
}

/**
 * The reach of a chart whose bars grow both ways from its baseline: the largest difference either way,
 * at least `floor` so a guild whose players all sit close to the average does not fill the chart.
 */
export const divergingScale = (differences: readonly number[], floor = 0.2) =>
  Math.max(floor, ...differences.map((difference) => Math.abs(difference)))

/** Gridlines both ways from the baseline: about two round steps a side, mirrored, and the baseline. */
export function divergingTicks(scale: number): number[] {
  const side = chartTicks(scale, 2)
  return [...side.toReversed().map((value) => -value), 0, ...side]
}
