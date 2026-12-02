import type { GuildRaidHit } from "@/entities/guild-raid/performance"

import { enemyKey } from "./damage-view"

/**
 * The Damage hit list's own filters (spec: guild-performance-damage): they narrow the list and its spread
 * in the browser, never the summary's figures. Each list is "any of"; the team is "has every one".
 */
export type HitFilters = {
  /** Guild player ids. */
  players: readonly string[]
  /** Enemy keys, `<Difficulty>:<set>:<encounterIndex>`. */
  targets: readonly string[]
  /** ISO instants; a hit counts when it completed in [from, until]. */
  from: string | null
  until: string | null
  /** Hero or Machine of War ids the team must all hold. */
  units: readonly string[]
}

export const EMPTY_HIT_FILTERS: HitFilters = {
  players: [],
  targets: [],
  from: null,
  until: null,
  units: [],
}

const KEYS = {
  players: "hp",
  targets: "ht",
  units: "hu",
  from: "from",
  until: "until",
} as const

const list = (text: string | null) =>
  text ? [...new Set(text.split(",").filter(Boolean))] : []

const instant = (text: string | null) =>
  text && !Number.isNaN(Date.parse(text)) ? new Date(text).toISOString() : null

/**
 * Reads the filters. Links from before the list filters still work: `encounter=` (the removed encounter
 * list) picks that one target, and `player=` (the removed toolbar Player) that one player.
 */
export function parseHitFilters(params: URLSearchParams): HitFilters {
  return {
    players: list(params.get(KEYS.players) ?? params.get("player")),
    targets: list(params.get(KEYS.targets) ?? params.get("encounter")),
    from: instant(params.get(KEYS.from)),
    until: instant(params.get(KEYS.until)),
    units: list(params.get(KEYS.units)),
  }
}

/** Adds the set filters to `params`, leaving the empty ones out. */
export function writeHitFilters(params: URLSearchParams, filters: HitFilters) {
  if (filters.players.length > 0) {
    params.set(KEYS.players, filters.players.join(","))
  }
  if (filters.targets.length > 0) {
    params.set(KEYS.targets, filters.targets.join(","))
  }
  if (filters.from) params.set(KEYS.from, filters.from)
  if (filters.until) params.set(KEYS.until, filters.until)
  if (filters.units.length > 0) params.set(KEYS.units, filters.units.join(","))
}

export const hasHitFilters = (filters: HitFilters) =>
  filters.players.length > 0 ||
  filters.targets.length > 0 ||
  filters.from !== null ||
  filters.until !== null ||
  filters.units.length > 0

export function applyHitFilters(
  hits: readonly GuildRaidHit[],
  filters: HitFilters
): readonly GuildRaidHit[] {
  if (!hasHitFilters(filters)) return hits
  const from = filters.from ? Date.parse(filters.from) : -Infinity
  const until = filters.until ? Date.parse(filters.until) : Infinity
  return hits.filter((hit) => {
    const at = Date.parse(hit.completedAt)
    return (
      (filters.players.length === 0 ||
        filters.players.includes(hit.player.playerId)) &&
      (filters.targets.length === 0 ||
        filters.targets.includes(enemyKey(hit))) &&
      at >= from &&
      at <= until &&
      filters.units.every((unit) =>
        hit.units.some((member) => member.unitId === unit)
      )
    )
  })
}

const pad = (value: number) => String(value).padStart(2, "0")

/** A `datetime-local` value (local time, to the minute) for an ISO instant. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return ""
  const date = new Date(iso)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** The ISO instant for a `datetime-local` value; null when it is empty or invalid. */
export function fromLocalInput(value: string): string | null {
  if (!value) return null
  const at = new Date(value)
  return Number.isNaN(at.getTime()) ? null : at.toISOString()
}
