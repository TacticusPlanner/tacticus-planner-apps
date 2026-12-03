import { ratioTo } from "@/entities/guild-raid/performance"
import type {
  GuildRaidEnemySummary,
  GuildRaidHit,
  GuildRaidOverall,
  GuildRaidPlayerFigures,
  RaidAccessFlags,
} from "@/entities/guild-raid/performance"

import { enemyKey, figuresOf, selectHits } from "./damage-view"
import { applyHitFilters, hasHitFilters } from "./hit-filters"
import type { HitFilters } from "./hit-filters"

/**
 * The Damage tab's figures for one selection (`enemy`, or null for every encounter in the
 * view). Filtered, the figures follow the list where the browser holds the hits they need: every hit at Whole
 * guild, the caller's own at Own hits only (the guild average stays the summary's). Between those levels the
 * guild figures stay the summary's.
 *
 * Returns `listedHits` (the list's hits, null until they load), `summaryFigures` (the summary's for the picked
 * encounter or the view), `figures` (what the stat tiles show), `own` (the caller's), `guild` and
 * `averageRatio` (picked players at Whole guild against the guild, every other filter kept), and `hidden` (hits
 * the summary counts that the caller cannot see, at Own and totals).
 */
export function encounterFigures({
  hits,
  filters,
  enemy,
  overall,
  ownRow,
  flags,
}: {
  hits: readonly GuildRaidHit[] | null
  filters: HitFilters
  enemy: GuildRaidEnemySummary | null
  overall: GuildRaidOverall
  ownRow: GuildRaidPlayerFigures | null
  flags: Pick<RaidAccessFlags, "level" | "seesOthers">
}) {
  const key = enemy ? enemyKey(enemy) : null
  const listedHits = hits ? applyHitFilters(hits, filters) : null
  const listed =
    listedHits && hasHitFilters(filters) ? figuresOf(listedHits) : null
  const summaryFigures = enemy ?? overall
  const figures = listed && flags.seesOthers ? listed : summaryFigures
  const own =
    listed && flags.level === "ownOnly"
      ? listed
      : enemy
        ? (ownRow?.enemies.find((row) => enemyKey(row) === key) ?? null)
        : ownRow
  const guild =
    flags.seesOthers && listed && hits && filters.players.length > 0
      ? figuresOf(applyHitFilters(hits, { ...filters, players: [] }))
      : null
  const averageRatio =
    guild && figures.averageDamage != null
      ? ratioTo(figures.averageDamage, guild.averageDamage)
      : null
  // The list keeps every encounter, so its Target filter can widen again; the summary's own hits are the
  // picked encounter's.
  const figureHits = hits ? selectHits(hits, key) : null
  const hidden =
    flags.level === "ownAndTotals" && summaryFigures.hits != null && figureHits
      ? summaryFigures.hits - figureHits.length
      : 0
  return {
    listedHits,
    summaryFigures,
    figures,
    own,
    guild,
    averageRatio,
    hidden,
  }
}
