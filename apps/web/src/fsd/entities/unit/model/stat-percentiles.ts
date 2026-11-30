/**
 * How a character's stats compare with every other character's, as the Library's "Stat percentiles"
 * radar shows them: every character evaluated at one fixed reference (Mythic Wings, Adamantine II),
 * and the share of characters strictly below.
 *
 * The reference uses V1's `calculateStat` formula and rounding, not V2's `statAtRank`: both scale
 * every character by the same factor, but keeping V1's rounding keeps the numbers V1 players know.
 */

// V1 `calculateStat` at Adamantine II and Mythic Wings: rank factor 1.252^17 (Diamond III) plus a
// linear 5 per rank past it, times the star factor 1 + 0.1 × 14.
const referenceFactor = (1.252 ** 17 + 5 * 2) * (1 + 0.1 * 14)

/** A base stat at the reference (Mythic Wings, Adamantine II). */
export const statAtReference = (base: number): number =>
  Math.round(base * referenceFactor)

/** 0–100: the share of `population` strictly lower than `value` (ties don't count as lower). */
export function percentileBelow(
  value: number,
  population: readonly number[]
): number {
  if (population.length === 0) return 0
  return (
    (population.filter((candidate) => candidate < value).length /
      population.length) *
    100
  )
}

/** 0–100: the share of `population` strictly higher than `value`. */
function percentileAbove(value: number, population: readonly number[]): number {
  if (population.length === 0) return 0
  return (
    (population.filter((candidate) => candidate > value).length /
      population.length) *
    100
  )
}

/** Where one stat sits among all characters: the shares strictly below and strictly above (0–100). */
type StatStanding = { below: number; above: number }

const standing = (
  value: number,
  population: readonly number[]
): StatStanding => ({
  below: percentileBelow(value, population),
  above: percentileAbove(value, population),
})

/** Where a character's Health and Armour sit among all characters. */
export type ToughnessStanding = {
  health: StatStanding
  armour: StatStanding
}

/** Each character's Health and Armour standing among `characters`, by id. */
export function toughnessStandings(
  characters: readonly { id: string; health: number; armour: number }[]
): Map<string, ToughnessStanding> {
  const health = characters.map((character) =>
    statAtReference(character.health)
  )
  const armour = characters.map((character) =>
    statAtReference(character.armour)
  )
  return new Map(
    characters.map((character, index) => [
      character.id,
      {
        health: standing(health[index] ?? 0, health),
        armour: standing(armour[index] ?? 0, armour),
      },
    ])
  )
}
