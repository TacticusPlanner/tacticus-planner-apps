import { tokensPer10M } from "@/entities/guild-raid/performance"
import type {
  GuildRaidDifficulty,
  GuildRaidLoopSummary,
} from "@/entities/guild-raid/performance"
import type { GuildRaidEncounterModifier } from "@/entities/guild-raid/setting"
import { DIFFICULTIES } from "@/features/guild-raid-filters"

export type LoopMetric = "tokens" | "efficiency" | "players" | "bombs"

/** One boss card: its loop rows by loop number. */
export type BossLoops = {
  key: string
  unitSetId: string | null
  difficulty: GuildRaidDifficulty
  set: number
  rows: Map<number, GuildRaidLoopSummary>
}

/** Battle hits (raid tokens) on a loop row's boss and its primes; bombs spend none. */
const rowTokens = (row: GuildRaidLoopSummary) =>
  row.bossHits + row.leftPrimeHits + row.rightPrimeHits

export function metricValue(
  row: GuildRaidLoopSummary,
  metric: LoopMetric
): number | null {
  switch (metric) {
    case "tokens":
      return rowTokens(row)
    case "efficiency":
      return tokensPer10M(rowTokens(row), row.bossMaximumHp)
    case "players":
      return row.members
    case "bombs":
      return row.bombs
  }
}

/** Boss cards in fight order (rarity, then set). */
export function groupLoops(
  loops: readonly GuildRaidLoopSummary[]
): BossLoops[] {
  const cards = new Map<string, BossLoops>()
  for (const row of loops) {
    const key = `${row.difficulty}:${row.set}`
    let card = cards.get(key)
    if (!card) {
      card = {
        key,
        unitSetId: row.unitSetId,
        difficulty: row.difficulty,
        set: row.set,
        rows: new Map(),
      }
      cards.set(key, card)
    }
    card.unitSetId ??= row.unitSetId
    card.rows.set(row.loop, row)
  }
  return [...cards.values()].toSorted((a, b) => {
    const byRarity =
      DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty)
    return byRarity !== 0 ? byRarity : a.set - b.set
  })
}

export const loopCount = (loops: readonly GuildRaidLoopSummary[]) =>
  loops.reduce((max, row) => Math.max(max, row.loop), 0)

export type LoopTiles = {
  /** Loops followed by a later loop. */
  completed: number
  /** Where the latest loop stands: its last row's rarity and set. */
  nowAt: { difficulty: GuildRaidDifficulty; set: number } | null
  daysPerLoop: number | null
  tokensPerLoop: number | null
  firstLoopTokens: number | null
  leastEfficient: {
    unitSetId: string | null
    difficulty: GuildRaidDifficulty
    set: number
    value: number
  } | null
  skippedPrimes: {
    unitSetId: string | null
    difficulty: GuildRaidDifficulty
    set: number
    loop: number
    side: "left" | "right"
  }[]
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * The season summary tiles under the boss cards (spec: guild-performance-loops). The loop counts, days and tokens are
 * season-wide; the least efficient boss and the skipped primes cover only the shown cards (`shown`, by default all).
 */
export function loopTiles(
  loops: readonly GuildRaidLoopSummary[],
  shown: (row: {
    difficulty: GuildRaidDifficulty
    set: number
  }) => boolean = () => true
): LoopTiles {
  const count = loopCount(loops)
  const completed = Math.max(0, count - 1)
  const tokensByLoop = new Map<number, number>()
  for (const row of loops) {
    tokensByLoop.set(
      row.loop,
      (tokensByLoop.get(row.loop) ?? 0) + rowTokens(row)
    )
  }
  const completedTokens = [...tokensByLoop]
    .filter(([loop]) => loop <= completed)
    .map(([, tokens]) => tokens)

  const firstHit = loops
    .filter((row) => row.loop === 1)
    .reduce<number | null>((min, row) => {
      const at = Date.parse(row.firstHitAt)
      return min === null || at < min ? at : min
    }, null)
  const lastCompletedHit = loops
    .filter((row) => row.loop === completed)
    .reduce<number | null>((max, row) => {
      const at = Date.parse(row.lastHitAt)
      return max === null || at > max ? at : max
    }, null)

  const latest =
    groupLoops(loops.filter((row) => row.loop === count)).at(-1) ?? null

  const efficiency = groupLoops(loops.filter(shown))
    .map((card) => {
      const values = [...card.rows.values()]
        .map((row) => tokensPer10M(rowTokens(row), row.bossMaximumHp))
        .filter((value): value is number => value !== null)
      return values.length > 0
        ? {
            unitSetId: card.unitSetId,
            difficulty: card.difficulty,
            set: card.set,
            value: values.reduce((a, b) => a + b, 0) / values.length,
          }
        : null
    })
    .filter((entry) => entry !== null)

  return {
    completed,
    nowAt: latest ? { difficulty: latest.difficulty, set: latest.set } : null,
    daysPerLoop:
      completed > 0 && firstHit !== null && lastCompletedHit !== null
        ? (lastCompletedHit - firstHit) / DAY_MS / completed
        : null,
    tokensPerLoop:
      completedTokens.length > 0
        ? completedTokens.reduce((a, b) => a + b, 0) / completedTokens.length
        : null,
    firstLoopTokens: completed > 0 ? (tokensByLoop.get(1) ?? null) : null,
    leastEfficient: efficiency.reduce<LoopTiles["leastEfficient"]>(
      (worst, entry) =>
        worst === null || entry.value > worst.value ? entry : worst,
      null
    ),
    skippedPrimes: loops.filter(shown).flatMap((row) => [
      ...(row.leftPrimeOutcome === "Skipped"
        ? [
            {
              unitSetId: row.unitSetId,
              difficulty: row.difficulty,
              set: row.set,
              loop: row.loop,
              side: "left" as const,
            },
          ]
        : []),
      ...(row.rightPrimeOutcome === "Skipped"
        ? [
            {
              unitSetId: row.unitSetId,
              difficulty: row.difficulty,
              set: row.set,
              loop: row.loop,
              side: "right" as const,
            },
          ]
        : []),
    ]),
  }
}

/** A boss card's modifier texts: only the encounters that have one. */
export type LoopModifiers = { boss?: string; left?: string; right?: string }

const MODIFIER_SIDES = ["boss", "left", "right"] as const

/** The season's modifiers by boss card key (`<Difficulty>:<set>`); encounter 0 is the boss, 1 and 2 its primes. */
export function modifiersByCard(
  encounters: readonly GuildRaidEncounterModifier[]
): Map<string, LoopModifiers> {
  const cards = new Map<string, LoopModifiers>()
  for (const encounter of encounters) {
    const text = encounter.text?.trim()
    const side = MODIFIER_SIDES[encounter.encounterIndex]
    if (!text || !side) continue
    const key = `${encounter.difficulty}:${encounter.set}`
    cards.set(key, { ...cards.get(key), [side]: text })
  }
  return cards
}

/**
 * A boss card's loop dialog: its rows in loop order, the season's tokens and hits per slot, the loops the boss
 * was killed in and reached, and the average tokens per 10M of boss HP over the loops that have one.
 */
export function loopCardTotals(card: BossLoops) {
  const rows = [...card.rows.values()].toSorted((a, b) => a.loop - b.loop)
  const efficiencies = rows
    .map((row) => tokensPer10M(rowTokens(row), row.bossMaximumHp))
    .filter((value): value is number => value !== null)
  return {
    rows,
    tokens: rows.reduce((sum, row) => sum + rowTokens(row), 0),
    bossHits: rows.reduce((sum, row) => sum + row.bossHits, 0),
    leftPrimeHits: rows.reduce((sum, row) => sum + row.leftPrimeHits, 0),
    rightPrimeHits: rows.reduce((sum, row) => sum + row.rightPrimeHits, 0),
    killed: rows.filter((row) => row.bossOutcome === "Killed").length,
    reached: rows.filter((row) => row.bossOutcome !== "NotStarted").length,
    efficiency:
      efficiencies.length > 0
        ? efficiencies.reduce((a, b) => a + b, 0) / efficiencies.length
        : null,
  }
}
