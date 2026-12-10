import type {
  GuildRaidBossPick,
  GuildRaidDamageFilter,
  GuildRaidDifficulty,
  GuildRaidEncounterFilter,
  GuildRaidFilterRequest,
  GuildRaidSeasonRef,
} from "@/entities/guild-raid/performance"
import { AUTOMATIC_FILTER } from "@/entities/guild-raid/performance"
import { DIFFICULTIES, sortPicks } from "@/features/guild-raid-filters"

import { parseHitFilters, writeHitFilters } from "./hit-filters"
import type { HitFilters } from "./hit-filters"

/** Everything the page keeps in its query string (spec: guild-performance-shell). */
export type PerformanceView = {
  season: GuildRaidSeasonRef
  filter: GuildRaidFilterRequest
  /** The Damage hit list's own filters. */
  hits: HitFilters
  /** Performance's selected player (`pp`), a guild player id; Whole guild only. */
  player: string | null
  /** Performance's excluded players (`px`), sorted guild player ids; Whole guild only. */
  excluded: readonly string[]
}

/** A player id as the API writes it; anything else in `px` is dropped. */
const GUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i

const ids = (text: string | null) =>
  text
    ? [...new Set(text.split(",").filter(Boolean))].toSorted((a, b) =>
        a < b ? -1 : a > b ? 1 : 0
      )
    : []

/**
 * The view a caller's level may use: below Whole guild there is no player to pick and nobody to
 * exclude, so a shared link's `pp` and `px` are dropped (and never sent to the API, which refuses them).
 */
export function forLevel(
  view: PerformanceView,
  seesOthers: boolean
): PerformanceView {
  return seesOthers ? view : { ...view, player: null, excluded: [] }
}

const encounterValues = {
  boss: "Boss",
  primes: "Primes",
  all: "All",
} as const satisfies Record<string, GuildRaidEncounterFilter>
const damageValues = {
  battle: "Battle",
  bomb: "Bomb",
  all: "All",
} as const satisfies Record<string, GuildRaidDamageFilter>

const keyOf = <T extends string>(record: Record<string, T>, value: T) =>
  Object.entries(record).find(([, entry]) => entry === value)?.[0]

/** The API's automatic filter: the base when the guild's default filters cannot be read. */
export const DEFAULT_FILTER: GuildRaidFilterRequest = AUTOMATIC_FILTER

/** `bosses=auto` asks for the API's automatic pick where the guild's default is a custom one. */
const AUTO_BOSSES = "auto"

function parsePick(text: string): GuildRaidBossPick | null {
  const separator = text.lastIndexOf(":")
  if (separator <= 0) return null
  const difficulty = text.slice(separator + 1)
  return DIFFICULTIES.includes(difficulty as GuildRaidDifficulty)
    ? {
        bossId: text.slice(0, separator),
        difficulty: difficulty as GuildRaidDifficulty,
      }
    : null
}

const picksText = (picks: readonly GuildRaidBossPick[]) =>
  sortPicks(picks)
    .map((pick) => `${pick.bossId}:${pick.difficulty}`)
    .join(",")

/** Whether two boss picks are the same, whatever their order; `null` (automatic) equals only itself. */
export function sameBosses(
  a: readonly GuildRaidBossPick[] | null,
  b: readonly GuildRaidBossPick[] | null
): boolean {
  if (a === null || b === null) return a === b
  return picksText(a) === picksText(b)
}

/**
 * Reads the view from the query string. An omitted filter key means the guild's default filter
 * (`base`); anything the page cannot use falls back to it too.
 */
export function parseView(
  params: URLSearchParams,
  base: GuildRaidFilterRequest
): PerformanceView {
  const seasonText = params.get("season")
  const season =
    seasonText && /^\d+$/.test(seasonText) ? Number(seasonText) : "latest"

  const bossesText = params.get("bosses")
  let bosses = base.bosses
  if (bossesText === AUTO_BOSSES) {
    bosses = null
  } else if (bossesText !== null) {
    const parts = bossesText.split(",").filter(Boolean)
    const picks = parts.map(parsePick)
    // A malformed pair drops the whole pick: the default applies.
    if (picks.every((pick) => pick !== null)) bosses = sortPicks(picks)
  }

  const enc = params.get("enc")
  const dmg = params.get("dmg")
  const kills = params.get("kills")
  return {
    season,
    filter: {
      bosses,
      encounters:
        enc && Object.hasOwn(encounterValues, enc)
          ? encounterValues[enc as keyof typeof encounterValues]
          : base.encounters,
      damage:
        dmg && Object.hasOwn(damageValues, dmg)
          ? damageValues[dmg as keyof typeof damageValues]
          : base.damage,
      kills: kills === "1" ? "Include" : kills === "0" ? "Exclude" : base.kills,
    },
    hits: parseHitFilters(params),
    player: params.get("pp") || null,
    // The API answers 400 to a malformed id, so a hand-edited link keeps only the well-formed ones.
    excluded: ids(params.get("px")).filter((id) => GUID.test(id)),
  }
}

/** Writes the view back, leaving out every filter equal to the guild's default (`base`). */
export function writeView(
  view: PerformanceView,
  base: GuildRaidFilterRequest
): URLSearchParams {
  const params = new URLSearchParams()
  if (view.season !== "latest") params.set("season", String(view.season))
  const { filter } = view
  if (!sameBosses(filter.bosses, base.bosses)) {
    params.set(
      "bosses",
      filter.bosses === null ? AUTO_BOSSES : picksText(filter.bosses)
    )
  }
  if (filter.encounters !== base.encounters) {
    params.set("enc", keyOf(encounterValues, filter.encounters) ?? "boss")
  }
  if (filter.damage !== base.damage) {
    params.set("dmg", keyOf(damageValues, filter.damage) ?? "battle")
  }
  if (filter.kills !== base.kills) {
    params.set("kills", filter.kills === "Include" ? "1" : "0")
  }
  writeHitFilters(params, view.hits)
  if (view.player) params.set("pp", view.player)
  if (view.excluded.length > 0)
    params.set("px", ids(view.excluded.join(",")).join(","))
  return params
}

/** How many of the four filter groups differ from the guild's default (the Filters badge). */
export function changedFilterCount(
  filter: GuildRaidFilterRequest,
  base: GuildRaidFilterRequest
): number {
  return [
    !sameBosses(filter.bosses, base.bosses),
    filter.encounters !== base.encounters,
    filter.damage !== base.damage,
    filter.kills !== base.kills,
  ].filter(Boolean).length
}
