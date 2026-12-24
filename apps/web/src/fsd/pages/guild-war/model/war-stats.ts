import { attackUnits } from "./lineup-edit"
import type { GuildWar, GuildWarAttack } from "./types"

/** Attacks won and lost (an attack without a result counts as neither). */
export function attackResults(attacks: readonly GuildWarAttack[]) {
  return {
    won: attacks.filter((attack) => attack.result === "won").length,
    lost: attacks.filter((attack) => attack.result === "lost").length,
  }
}

/** The tokens a war has left of its season's attempts; never negative. */
export function tokensLeft(war: GuildWar | null, maxAttempts: number) {
  return Math.max(0, maxAttempts - (war?.tokensUsed ?? 0))
}

/**
 * What logging an attack is checked against: the units it may not use (`taken`) and the tokens
 * left. A war synced from the game lists every unit and token the game used, also those of attacks
 * the log lacks (losses that left the file's battle log). Only the logged attacks' units and tokens
 * count there, as the API checks; the other used units (`usedInGame`) stay pickable, so the missing
 * attacks can be added.
 */
export function warUsage(
  war: GuildWar | null,
  maxAttempts: number
): {
  taken: ReadonlySet<string>
  usedInGame: ReadonlySet<string>
  tokensLeft: number
} {
  const deployed = war?.deployedUnitIds ?? []
  if (!war?.sync) {
    return {
      taken: new Set(deployed),
      usedInGame: new Set(),
      tokensLeft: tokensLeft(war, maxAttempts),
    }
  }
  const taken = new Set(
    war.attacks.flatMap((attack) =>
      attackUnits(attack).map(({ unit }) => unit.unitId)
    )
  )
  return {
    taken,
    usedInGame: new Set(deployed.filter((id) => !taken.has(id))),
    tokensLeft: Math.max(0, maxAttempts - war.attacks.length),
  }
}
