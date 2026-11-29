import type {
  GuildRaidBossPick,
  GuildRaidDamageFilter,
  GuildRaidDifficulty,
  GuildRaidEncounterFilter,
  GuildRaidFilterRequest,
  GuildRaidSeasonRef,
} from "@/entities/guild-raid/performance"

/** Everything the page keeps in its query string (spec: guild-performance-shell). */
export type PerformanceView = {
  season: GuildRaidSeasonRef
  filter: GuildRaidFilterRequest
  /** A guild player id, Whole guild only. */
  player: string | null
  /** `<unitSetId>:<Difficulty>` of the Damage selection, or null for All encounters. */
  encounter: string | null
}

export const DIFFICULTIES: readonly GuildRaidDifficulty[] = [
  "Common",
  "Uncommon",
  "Rare",
  "Epic",
  "Legendary",
  "Mythic",
]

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

export const DEFAULT_FILTER: GuildRaidFilterRequest = {
  bosses: null,
  encounters: "Boss",
  damage: "Battle",
  kills: "Exclude",
}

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

/** Sorted by difficulty then boss id, so equal picks give equal URLs. */
export function sortPicks(
  picks: readonly GuildRaidBossPick[]
): GuildRaidBossPick[] {
  return picks.toSorted((a, b) => {
    const byRarity =
      DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty)
    if (byRarity !== 0) return byRarity
    return a.bossId < b.bossId ? -1 : a.bossId > b.bossId ? 1 : 0
  })
}

/** Reads the view from the query string; anything the page cannot use falls back to its default. */
export function parseView(params: URLSearchParams): PerformanceView {
  const seasonText = params.get("season")
  const season =
    seasonText && /^\d+$/.test(seasonText) ? Number(seasonText) : "latest"

  const bossesText = params.get("bosses")
  let bosses: GuildRaidBossPick[] | null = null
  if (bossesText !== null) {
    const parts = bossesText.split(",").filter(Boolean)
    const picks = parts.map(parsePick)
    // A malformed pair drops the whole pick: the automatic default applies.
    bosses = picks.every((pick) => pick !== null) ? sortPicks(picks) : null
  }

  const enc = params.get("enc")
  const dmg = params.get("dmg")
  return {
    season,
    filter: {
      bosses,
      encounters:
        enc && enc in encounterValues
          ? encounterValues[enc as keyof typeof encounterValues]
          : DEFAULT_FILTER.encounters,
      damage:
        dmg && dmg in damageValues
          ? damageValues[dmg as keyof typeof damageValues]
          : DEFAULT_FILTER.damage,
      kills: params.get("kills") === "1" ? "Include" : "Exclude",
    },
    player: params.get("player") || null,
    encounter: params.get("encounter") || null,
  }
}

/** Writes the view back, leaving out every value that is its default. */
export function writeView(view: PerformanceView): URLSearchParams {
  const params = new URLSearchParams()
  if (view.season !== "latest") params.set("season", String(view.season))
  const { filter } = view
  if (filter.bosses !== null) {
    params.set(
      "bosses",
      sortPicks(filter.bosses)
        .map((pick) => `${pick.bossId}:${pick.difficulty}`)
        .join(",")
    )
  }
  if (filter.encounters !== DEFAULT_FILTER.encounters) {
    params.set("enc", keyOf(encounterValues, filter.encounters) ?? "boss")
  }
  if (filter.damage !== DEFAULT_FILTER.damage) {
    params.set("dmg", keyOf(damageValues, filter.damage) ?? "battle")
  }
  if (filter.kills === "Include") params.set("kills", "1")
  if (view.player) params.set("player", view.player)
  if (view.encounter) params.set("encounter", view.encounter)
  return params
}

/** How many of the four filter groups differ from the default (the Filters badge). */
export function changedFilterCount(filter: GuildRaidFilterRequest): number {
  return [
    filter.bosses !== null,
    filter.encounters !== DEFAULT_FILTER.encounters,
    filter.damage !== DEFAULT_FILTER.damage,
    filter.kills !== DEFAULT_FILTER.kills,
  ].filter(Boolean).length
}
