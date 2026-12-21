/** A run of consecutive battles, 1-based and inclusive (`from` ≤ `to`). */
export interface BattleRun {
  from: number
  to: number
}

/** Battles (1-based) grouped into runs of consecutive ones, in ascending order: [4, 12] gives
 *  4 and 12, [1, 2, 3, 5] gives 1–3 and 5. */
export function battleRuns(battles: readonly number[]): BattleRun[] {
  const sorted = [...new Set(battles)].toSorted((a, b) => a - b)
  const runs: BattleRun[] = []
  for (const battle of sorted) {
    const last = runs.at(-1)
    if (last && battle === last.to + 1) last.to = battle
    else runs.push({ from: battle, to: battle })
  }
  return runs
}

/** Runs written the way the team card writes battles: "4", "8–14", "1–3, 5–11". */
export function formatBattleRuns(runs: readonly BattleRun[]): string {
  return runs
    .map(({ from, to }) => (from === to ? String(from) : `${from}–${to}`))
    .join(", ")
}

/**
 * The battles 1..`depth` a team still has to play: those past its contiguous cleared battles
 * (1..`clearedThrough`) that are not among the ones it cleared after a gap (REQ-300).
 */
export function battlesLeft(
  clearedThrough: number,
  clearedAfterGap: readonly number[],
  depth: number
): number[] {
  const done = new Set(clearedAfterGap)
  const left: number[] = []
  for (let battle = clearedThrough + 1; battle <= depth; battle += 1)
    if (!done.has(battle)) left.push(battle)
  return left
}

/** A team's cleared battles split the way its card reads them: the contiguous ones from battle 1
 *  (`clearedThrough`) and the ones cleared after the first gap (`clearedAfterGap`). */
export function splitClearedBattles(cleared: readonly number[]): {
  clearedThrough: number
  clearedAfterGap: number[]
} {
  const runs = battleRuns(cleared)
  const clearedThrough = runs[0]?.from === 1 ? runs[0].to : 0
  return {
    clearedThrough,
    clearedAfterGap: [...new Set(cleared)]
      .filter((battle) => battle > clearedThrough)
      .toSorted((a, b) => a - b),
  }
}

/** Runs short enough for a narrow pill: all of them when there are at most `max`, else the first
 *  one and how many battles the rest hold ("4 +3"). */
export function compactBattleRuns(
  runs: readonly BattleRun[],
  max = 2
): { shown: string; more: number } {
  if (runs.length <= max) return { shown: formatBattleRuns(runs), more: 0 }
  const [first, ...rest] = runs
  return {
    shown: formatBattleRuns(first ? [first] : []),
    more: rest.reduce((sum, run) => sum + run.to - run.from + 1, 0),
  }
}
