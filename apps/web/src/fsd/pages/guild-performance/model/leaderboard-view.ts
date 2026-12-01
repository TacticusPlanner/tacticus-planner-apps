import type { GuildRaidDifficulty } from "@/entities/guild-raid/performance"
import { DIFFICULTIES } from "@/features/guild-raid-filters"

/** Places for damages sorted high to low; equal damages share a place (3,100,000, 2,480,000, 2,480,000 → 1, 2, 2). */
export function placements(damages: readonly number[]): number[] {
  return damages.map((damage, index) => {
    const first = damages.findIndex((other) => other === damage)
    return (first === -1 ? index : first) + 1
  })
}

/** A row's bar: its share of the card's top hit, in percent. */
export const shareOfBest = (damage: number, best: number) =>
  best > 0 ? Math.round((damage / best) * 100) : 0

type Encounter = {
  difficulty: GuildRaidDifficulty
  set: number
  encounterIndex: number
}

type BossSet = { difficulty: GuildRaidDifficulty; set: number }

/** The highest set first: the highest rarity, then its highest set (M3, M2, M1, L5, L4 ...). */
export function highestFirst(a: BossSet, b: BossSet): number {
  const byRarity =
    DIFFICULTIES.indexOf(b.difficulty) - DIFFICULTIES.indexOf(a.difficulty)
  return byRarity === 0 ? b.set - a.set : byRarity
}

/** The highest set first, each set's boss before its left and right primes (the Damage encounter list). */
export function byEncounterHighestFirst(a: Encounter, b: Encounter): number {
  const bySet = highestFirst(a, b)
  return bySet === 0 ? a.encounterIndex - b.encounterIndex : bySet
}

/** One boss set as it stands in the game: left prime, boss, right prime. A slot without hits is null. */
export type EncounterRow<T> = {
  key: string
  left: T | null
  boss: T | null
  right: T | null
}

/** The encounters as one row per boss set, the highest set first (encounter 0 is the boss, 1 and 2 its primes). */
export function encounterRows<T extends Encounter>(
  encounters: readonly T[]
): EncounterRow<T>[] {
  const rows = new Map<string, EncounterRow<T> & Encounter>()
  for (const encounter of encounters) {
    const key = `${encounter.difficulty}:${encounter.set}`
    const row = rows.get(key) ?? {
      key,
      difficulty: encounter.difficulty,
      set: encounter.set,
      encounterIndex: 0,
      left: null,
      boss: null,
      right: null,
    }
    if (encounter.encounterIndex === 0) row.boss = encounter
    else if (encounter.encounterIndex === 1) row.left = encounter
    else if (encounter.encounterIndex === 2) row.right = encounter
    rows.set(key, row)
  }
  return [...rows.values()]
    .toSorted(highestFirst)
    .map(({ key, left, boss, right }) => ({ key, left, boss, right }))
}
