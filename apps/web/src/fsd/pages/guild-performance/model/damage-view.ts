import type {
  GuildRaidDifficulty,
  GuildRaidEnemySummary,
  GuildRaidHit,
  GuildRaidSummary,
  GuildRaidTopHit,
} from "@/entities/guild-raid/performance"
import { DIFFICULTIES } from "@/features/guild-raid-filters"

/**
 * An enemy's position, `<Difficulty>:<set>:<encounterIndex>`: the Damage selection's key in the URL. Two slots
 * with the same unit (Silent King's two Menhir primes) are two enemies.
 */
export const enemyKey = (enemy: {
  difficulty: GuildRaidDifficulty
  set: number
  encounterIndex: number
}) => `${enemy.difficulty}:${enemy.set}:${enemy.encounterIndex}`

/** Orders encounters by rarity, then set, then the boss before its primes. */
export const targetRank = (enemy: {
  difficulty: GuildRaidDifficulty
  set: number
  encounterIndex: number
}) =>
  (DIFFICULTIES.indexOf(enemy.difficulty) * 1000 + enemy.set) * 10 +
  enemy.encounterIndex

/** One rarity in view with its sets as runs, e.g. Mythic with `["1–2", "4"]`. */
export type SetRange = { difficulty: GuildRaidDifficulty; runs: string[] }

/** Each rarity in view with its (1-based) sets as runs, highest rarity first; the caller words them. */
export function setRanges(
  enemies: readonly Pick<GuildRaidEnemySummary, "difficulty" | "set">[]
): SetRange[] {
  return DIFFICULTIES.toReversed().flatMap((difficulty) => {
    const sets = [
      ...new Set(
        enemies
          .filter((enemy) => enemy.difficulty === difficulty)
          .map((enemy) => enemy.set + 1)
      ),
    ].toSorted((a, b) => a - b)
    if (sets.length === 0) return []
    const runs: string[] = []
    let start = sets[0] ?? 0
    let end = start
    for (const set of [...sets.slice(1), Number.NaN]) {
      if (set === end + 1) {
        end = set
        continue
      }
      runs.push(start === end ? String(start) : `${start}–${end}`)
      start = set
      end = set
    }
    return [{ difficulty, runs }]
  })
}

/** Each enemy's guild average by key, for "vs avg" and the spread colours. */
export function averagesByEnemy(
  enemies: readonly GuildRaidEnemySummary[] | null | undefined
) {
  return new Map(
    (enemies ?? []).map((enemy) => [enemyKey(enemy), enemy.averageDamage])
  )
}

/** The hits on one encounter, or all of them. */
export function selectHits(
  hits: readonly GuildRaidHit[],
  encounter: string | null
) {
  return encounter === null
    ? hits
    : hits.filter((hit) => enemyKey(hit) === encounter)
}

/** Figures shaped like the summary's, from hits in the browser; the average is null without hits. */
export type HitFigures = {
  hits: number
  players: number
  averageDamage: number | null
  maxDamage: number | null
  topHits: GuildRaidTopHit[]
}

/**
 * The figures of `hits` as the summary computes them: the count, distinct players, the mean damage, and the
 * best hit (ties go to the earlier one) with its team and player.
 */
export function figuresOf(hits: readonly GuildRaidHit[]): HitFigures {
  const best = hits.reduce<GuildRaidHit | null>(
    (top, hit) =>
      top === null ||
      hit.damageDealt > top.damageDealt ||
      (hit.damageDealt === top.damageDealt && hit.completedAt < top.completedAt)
        ? hit
        : top,
    null
  )
  if (best === null) {
    return {
      hits: 0,
      players: 0,
      averageDamage: null,
      maxDamage: null,
      topHits: [],
    }
  }
  return {
    hits: hits.length,
    players: new Set(hits.map((hit) => hit.player.playerId)).size,
    averageDamage:
      hits.reduce((sum, hit) => sum + hit.damageDealt, 0) / hits.length,
    maxDamage: best.damageDealt,
    topHits: [
      { damage: best.damageDealt, units: best.units, player: best.player },
    ],
  }
}

export type RarityLine = {
  difficulty: GuildRaidDifficulty
  hits: number
  average: number
  best: number
  /** The best hit's player label, "you", or null (a guildmate). */
  bestBy: string | null
}

/**
 * The "Copy season summary" figures: one line per rarity in the filter, over its main bosses. The
 * average is weighted by hits; the best hit is the rarity's highest.
 */
export function rarityLines(summary: GuildRaidSummary): RarityLine[] {
  const enemies = summary.enemies ?? []
  return DIFFICULTIES.flatMap((difficulty) => {
    const rows = enemies.filter((enemy) => enemy.difficulty === difficulty)
    const hits = rows.reduce((sum, enemy) => sum + (enemy.hits ?? 0), 0)
    if (rows.length === 0 || hits === 0) return []
    const average =
      rows.reduce(
        (sum, enemy) => sum + enemy.averageDamage * (enemy.hits ?? 0),
        0
      ) / hits
    const best = rows
      .flatMap((enemy) => enemy.topHits ?? [])
      .reduce<GuildRaidTopHit | null>(
        (top, hit) => (top === null || hit.damage > top.damage ? hit : top),
        null
      )
    return [
      {
        difficulty,
        hits,
        average,
        best:
          best?.damage ??
          Math.max(...rows.map((enemy) => enemy.maxDamage ?? 0)),
        bestBy: best?.player
          ? best.player.isCaller
            ? "you"
            : best.player.label
          : null,
      },
    ]
  })
}
