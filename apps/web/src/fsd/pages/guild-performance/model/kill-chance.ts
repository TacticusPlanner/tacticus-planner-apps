import type { GuildRaidReadinessTotals } from "@/entities/guild-raid/performance"

export type BombDamage = NonNullable<GuildRaidReadinessTotals["bombDamage"]>

/** The least, the expected and the most damage `count` bombs do together. */
export const totalBombDamage = (
  count: number,
  { lowest, highest }: BombDamage
) => ({
  min: count * lowest,
  average: (count * (lowest + highest)) / 2,
  max: count * highest,
})

/** How many bombs `hp` takes: with the strongest hits only, and with the weakest. */
export const bombsNeeded = (hp: number, { lowest, highest }: BombDamage) => ({
  least: Math.ceil(hp / highest),
  most: Math.ceil(hp / lowest),
})

/**
 * The chance, 0…1, that `count` bombs do at least `hp` damage. Each does an even roll from `lowest` to `highest`, so
 * their sum follows the Irwin–Hall distribution. 0 and 1 are returned only when they are certain.
 */
export function killChance(hp: number, count: number, damage: BombDamage) {
  const { min, max } = totalBombDamage(count, damage)
  if (hp <= min) return 1
  if (hp > max) return 0
  // From here highest > lowest: with equal ends, min and max leave nothing between them.
  const x = (hp - min) / (damage.highest - damage.lowest)
  // The sum is symmetric, and its lower half needs fewer terms and loses no precision.
  return x <= count / 2 ? 1 - lowerTail(x, count) : lowerTail(count - x, count)
}

/** P(sum of `n` even rolls from 0 to 1 is at most `x`), for x up to n / 2. */
function lowerTail(x: number, n: number) {
  let sum = 0
  for (let k = 0; k <= x; k++) {
    // (−1)^k · (x − k)^n / (k! · (n − k)!)
    let term = k % 2 === 0 ? 1 : -1
    for (let i = 1; i <= n; i++) term *= (x - k) / (i <= k ? i : i - k)
    sum += term
  }
  return Math.min(1, Math.max(0, sum))
}
