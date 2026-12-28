import type { UnitId } from "@workspace/game-domain"

import type { ByHandCandidate } from "./by-hand-team"

/** Below this chance to win, a battle isn't worth playing by hand. */
export const MIN_CHANCE = 0.5

/** Teams shown at once. */
const TEAM_COUNT = 3
/** Random teams tried per roll. */
const TRIES = 400

/** What a battle's teams are rolled from. */
export type ByHandSearch = {
  slots: number
  /** The team power the most skulls allow. */
  maxPower: number
  /** The roster's characters the battle allows. */
  candidates: readonly ByHandCandidate[]
  /** A team's chance to win, 0 to 1. */
  chanceOf: (team: readonly ByHandCandidate[]) => number
}

export type ByHandTeam = {
  /** The same for the same characters. */
  key: string
  /** Strongest first. */
  units: readonly ByHandCandidate[]
  power: number
  chance: number
}

export type ByHandRoll = {
  /** Safest first. */
  teams: readonly ByHandTeam[]
  /** False when no team reached a fair chance, and these came closest. */
  fair: boolean
}

type Random = () => number

const powerOf = (units: readonly ByHandCandidate[]) =>
  units.reduce((total, { power }) => total + power, 0)

function shuffled<T>(items: readonly T[], random: Random): T[] {
  const result = [...items]
  for (let last = result.length - 1; last > 0; last -= 1) {
    const other = Math.floor(random() * (last + 1))
    const moved = result[last] as T
    result[last] = result[other] as T
    result[other] = moved
  }
  return result
}

/** The locked characters, then random ones that still fit the power. In half of the teams the last
 *  slot takes the strongest that fits, so that a weak start still uses the power up. */
function randomTeam(
  locked: readonly ByHandCandidate[],
  pool: readonly ByHandCandidate[],
  { slots, maxPower }: ByHandSearch,
  random: Random
): ByHandCandidate[] {
  const team = [...locked]
  let left = maxPower - powerOf(locked)
  let open = shuffled(pool, random)
  const strongestLast = random() < 0.5
  while (team.length < slots) {
    open = open.filter(({ power }) => power <= left)
    const next =
      strongestLast && team.length === slots - 1
        ? open.toSorted((a, b) => b.power - a.power)[0]
        : open[0]
    if (!next) break
    team.push(next)
    left -= next.power
    open = open.filter((unit) => unit !== next)
  }
  return team.toSorted((a, b) => b.power - a.power)
}

/** Up to `TEAM_COUNT` teams in their order, those led by different characters first. */
function varied(teams: readonly ByHandTeam[]): ByHandTeam[] {
  const leaders = new Set<UnitId | undefined>()
  const others: ByHandTeam[] = []
  const picked: ByHandTeam[] = []
  for (const team of teams) {
    const leader = team.units[0]?.id
    if (leaders.has(leader)) others.push(team)
    else picked.push(team)
    leaders.add(leader)
  }
  return [...picked, ...others].slice(0, TEAM_COUNT)
}

/**
 * Random teams for a battle that keep the most skulls: every one has the `locked` characters, and
 * `allowed` says who may fill the other slots. Teams with a fair chance to win come at random,
 * those not in `shown` first; without any, the ones that come closest. Empty when nothing fits.
 */
export function rollTeams(
  search: ByHandSearch,
  {
    locked,
    allowed,
    shown = new Set(),
    random = Math.random,
  }: {
    locked: ReadonlySet<UnitId>
    allowed: (id: UnitId) => boolean
    /** Keys of the teams on screen, which a new roll avoids. */
    shown?: ReadonlySet<string>
    random?: Random
  }
): ByHandRoll {
  const lockedUnits = search.candidates.filter(({ id }) => locked.has(id))
  if (powerOf(lockedUnits) > search.maxPower) return { teams: [], fair: false }
  const pool = search.candidates.filter(
    ({ id, power }) => power > 0 && !locked.has(id) && allowed(id)
  )
  const found = new Map<string, ByHandTeam>()
  for (let attempt = 0; attempt < TRIES; attempt += 1) {
    const units = randomTeam(lockedUnits, pool, search, random)
    const key = units
      .map(({ id }) => id)
      .toSorted((a, b) => a.localeCompare(b))
      .join(",")
    if (units.length === 0 || found.has(key)) continue
    found.set(key, {
      key,
      units,
      power: powerOf(units),
      chance: search.chanceOf(units),
    })
  }
  const bySafety = [...found.values()].toSorted((a, b) => b.chance - a.chance)
  const fair = bySafety.filter(({ chance }) => chance >= MIN_CHANCE)
  if (fair.length === 0)
    return { teams: bySafety.slice(0, TEAM_COUNT), fair: false }
  const order = shuffled(fair, random)
  const teams = [
    ...varied(order.filter(({ key }) => !shown.has(key))),
    ...order.filter(({ key }) => shown.has(key)),
  ].slice(0, TEAM_COUNT)
  return { teams: teams.toSorted((a, b) => b.chance - a.chance), fair: true }
}
