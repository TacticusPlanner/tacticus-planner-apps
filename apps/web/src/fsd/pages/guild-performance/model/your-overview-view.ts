import { band } from "@/entities/guild-raid/performance"
import type {
  Band,
  GuildRaidDifficulty,
  GuildRaidEnemySummary,
  GuildRaidHit,
  GuildRaidPlayerFigures,
  GuildRaidSummary,
} from "@/entities/guild-raid/performance"
import { DIFFICULTIES } from "@/features/guild-raid-filters"

import { enemyKey } from "./damage-view"
import { fairShareOf } from "./performance-view"

/**
 * Your overview (spec: guild-performance-your-overview). Every figure comes from the caller's `players`
 * row, `overall` and `enemies` of the summary, and the caller's hits from the hits read; this computes
 * only fair share, percentages, bands, orders and the Discord lines.
 */

export type YourSeason = {
  row: GuildRaidPlayerFigures
  /** `overall.hits` × `overall.averageDamage` ÷ `overall.players`; null where the level has no counts. */
  fairShare: number | null
  /** Damage over fair share. */
  damageRatio: number | null
  /** The caller's bombs while the damage filter is Battle; null otherwise. */
  bombs: number | null
  guildHits: number | null
  /** The encounter of the caller's best hit, and whether it is the guild's best there too. */
  best: { enemy: GuildRaidEnemySummary; guildBest: boolean } | null
}

/** Your season's four stats, or null when the caller has no hits in the filter. */
export function yourSeason(summary: GuildRaidSummary): YourSeason | null {
  const row = summary.players?.find((entry) => entry.player.isCaller)
  if (!row || row.hits === 0) return null
  const overall = summary.overall
  const fairShare = fairShareOf(summary)
  const enemies = new Map(
    (summary.enemies ?? []).map((enemy) => [enemyKey(enemy), enemy])
  )
  const bestFigures = row.enemies.find(
    (entry) => entry.maxDamage === row.maxDamage
  )
  const bestEnemy = bestFigures ? enemies.get(enemyKey(bestFigures)) : undefined
  return {
    row,
    fairShare,
    damageRatio:
      fairShare != null && fairShare > 0 ? row.damage / fairShare : null,
    bombs: summary.filter.damage === "Battle" ? row.bombs : null,
    guildHits: overall?.hits ?? null,
    best: bestEnemy
      ? {
          enemy: bestEnemy,
          guildBest:
            bestEnemy.maxDamage != null &&
            bestEnemy.maxDamage === row.maxDamage,
        }
      : null,
  }
}

type EncounterRow = {
  key: string
  enemy: GuildRaidEnemySummary
  guildAverage: number
  /** Null where the caller has no hit on this encounter (no hits in the filter). */
  you: { average: number; hits: number; ratio: number; band: Band } | null
}

export type EncounterComparison = {
  rows: EncounterRow[]
  /** The largest guild or caller average: every bar's full width. */
  scale: number
}

/**
 * "Your average vs the guild's, per encounter": a row per encounter the caller hit, in the summary's
 * order (rarity, set, boss then primes). Without a hit of theirs, the guild's averages alone.
 */
export function encounterComparison(
  summary: GuildRaidSummary
): EncounterComparison {
  const row = summary.players?.find((entry) => entry.player.isCaller)
  const mine = new Map(
    (row?.enemies ?? []).map((entry) => [enemyKey(entry), entry])
  )
  const enemies = summary.enemies ?? []
  const shown =
    mine.size > 0
      ? enemies.filter((enemy) => mine.has(enemyKey(enemy)))
      : enemies
  const rows = shown.map((enemy): EncounterRow => {
    const key = enemyKey(enemy)
    const figures = mine.get(key)
    const ratio =
      figures && enemy.averageDamage > 0
        ? figures.averageDamage / enemy.averageDamage
        : null
    return {
      key,
      enemy,
      guildAverage: enemy.averageDamage,
      you:
        figures && ratio != null
          ? {
              average: figures.averageDamage,
              hits: figures.hits,
              ratio,
              band: band(ratio),
            }
          : null,
    }
  })
  return {
    rows,
    scale: Math.max(
      1,
      ...rows.flatMap((entry) => [entry.guildAverage, entry.you?.average ?? 0])
    ),
  }
}

export type BestHit = {
  hit: GuildRaidHit
  /** The hit over its encounter's guild average; null without one. */
  ratio: number | null
  band: Band | null
}

/** The caller's best hits in the filter, highest first. */
export function bestHits(
  summary: GuildRaidSummary,
  hits: readonly GuildRaidHit[],
  count = 5
): BestHit[] {
  const averages = new Map(
    (summary.enemies ?? []).map((enemy) => [
      enemyKey(enemy),
      enemy.averageDamage,
    ])
  )
  return ownHits(hits)
    .toSorted((a, b) => b.damageDealt - a.damageDealt)
    .slice(0, count)
    .map((hit) => {
      const average = averages.get(enemyKey(hit))
      const ratio =
        average != null && average > 0 ? hit.damageDealt / average : null
      return { hit, ratio, band: ratio == null ? null : band(ratio) }
    })
}

/** The hits read returns everyone's hits at Whole guild: the caller's alone. */
export const ownHits = (hits: readonly GuildRaidHit[]) =>
  hits.filter((hit) => hit.player.isCaller)

export type DiscordRarity = {
  difficulty: GuildRaidDifficulty
  hits: number
  average: number
  best: number
  /** The boss set of the best hit, for its name. */
  bestUnitSetId: string
}

/** The Discord summary's rarity lines from the caller's own hits, highest rarity first. */
export function discordRarities(
  hits: readonly GuildRaidHit[]
): DiscordRarity[] {
  const own = ownHits(hits)
  return DIFFICULTIES.toReversed().flatMap((difficulty) => {
    const rarity = own.filter((hit) => hit.difficulty === difficulty)
    if (rarity.length === 0) return []
    const best = rarity.reduce((top, hit) =>
      hit.damageDealt > top.damageDealt ? hit : top
    )
    return [
      {
        difficulty,
        hits: rarity.length,
        average:
          rarity.reduce((sum, hit) => sum + hit.damageDealt, 0) / rarity.length,
        best: best.damageDealt,
        bestUnitSetId: best.unitSetId,
      },
    ]
  })
}

/** The Discord summary's rarity lines from the caller's per-enemy figures, highest rarity first: for a
 *  summarised season, which keeps no hits. The average is the summed damage over the summed hits. */
export function copyLinesFromFigures(
  enemies: GuildRaidPlayerFigures["enemies"]
): DiscordRarity[] {
  return DIFFICULTIES.toReversed().flatMap((difficulty) => {
    const rarity = enemies.filter(
      (enemy) => enemy.difficulty === difficulty && enemy.hits > 0
    )
    if (rarity.length === 0) return []
    const hits = rarity.reduce((sum, enemy) => sum + enemy.hits, 0)
    const damage = rarity.reduce(
      (sum, enemy) => sum + enemy.averageDamage * enemy.hits,
      0
    )
    const best = rarity.reduce((top, enemy) =>
      enemy.maxDamage > top.maxDamage ? enemy : top
    )
    return [
      {
        difficulty,
        hits,
        average: damage / hits,
        best: best.maxDamage,
        bestUnitSetId: best.unitSetId,
      },
    ]
  })
}
