import type { GuildWarAttack } from "./types"

/**
 * The war's attacks grouped by the defenders they fought: each attack with the attacks that
 * continue it (`previousAttackId`), followed through, oldest first within a group. Groups come
 * newest first, by their latest attack. An attack that continues one the war no longer has starts
 * its own group.
 */
export function attackChains(
  attacks: readonly GuildWarAttack[]
): GuildWarAttack[][] {
  const order = new Map(attacks.map((attack, index) => [attack.id, index]))
  const root = new Map<string, string>()
  const rootOf = (attack: GuildWarAttack): string => {
    const known = root.get(attack.id)
    if (known) return known
    const seen = new Set<string>([attack.id])
    let current = attack
    for (;;) {
      const previousId = current.previousAttackId
      const previous =
        previousId && !seen.has(previousId)
          ? attacks[order.get(previousId) ?? -1]
          : undefined
      if (!previous) break
      seen.add(previous.id)
      current = previous
    }
    root.set(attack.id, current.id)
    return current.id
  }
  const groups = new Map<string, GuildWarAttack[]>()
  for (const attack of attacks) {
    const key = rootOf(attack)
    groups.set(key, [...(groups.get(key) ?? []), attack])
  }
  const latest = (group: readonly GuildWarAttack[]) =>
    Math.max(...group.map((attack) => order.get(attack.id) ?? 0))
  return [...groups.values()].toSorted((a, b) => latest(b) - latest(a))
}

/** The enemy characters an attack killed itself (not those killed before it). */
export function attackKills(attack: GuildWarAttack): number {
  return (
    attack.enemy?.characters.filter((unit) => unit.state === "killed").length ??
    0
  )
}
