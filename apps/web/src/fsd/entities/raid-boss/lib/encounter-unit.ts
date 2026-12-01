/**
 * Primes the game's encounter config gives one unit for both sides, keyed by that unit. Silent King's left and
 * right primes are both Menhir, while his board places Hapthatra on the left and Mesophet on the right; the
 * names tell the two apart ("Menhir – Hapthatra"), and both keep Menhir's portrait.
 */
const SHARED_PRIME_SIDES: Readonly<
  Record<string, Readonly<Record<1 | 2, string>>>
> = {
  GuildBoss3Minion3NecroMenhir: {
    1: "GuildBoss3Minion2NecroHapthatra",
    2: "GuildBoss3Minion1NecroMesophet",
  },
}

/**
 * The unit that names one side of a shared prime (`slot`: 1 left, 2 right), or undefined for an encounter
 * whose own unit tells it apart.
 */
export function sharedPrimeSide(
  unitSetId: string,
  slot: number
): string | undefined {
  const sides = SHARED_PRIME_SIDES[unitSetId]
  return sides && (slot === 1 || slot === 2) ? sides[slot] : undefined
}
