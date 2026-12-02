import type { Rarity } from "@workspace/game-domain"

import { zoneKindId } from "../lib/season"
import type { GuildWarSeason } from "../lib/season"
import { NO_DETAILS } from "./attack-draft"
import type { AttackDetails } from "./attack-draft"
import { EMPTY_ENEMY, enemyBuffs } from "./enemy-draft"
import type { EnemyDraft } from "./enemy-draft"
import type { GuildWar, GuildWarAttack } from "./types"

/** Whether an enemy unit was dead by the end of an attack (killed there or earlier). */
const dead = (state: string | null) =>
  state === "killed" || state === "killedEarlier"

/**
 * The enemy a further attack on the same defenders meets: the earlier attack's enemy, the characters
 * it killed (or that were killed before it) as killed earlier, the survivors' outcome not noted yet
 * (this attack decides it) at the Health they were left on, and the same Machine of War, zone buffs
 * and map. Empty when the earlier attack noted no enemy.
 */
export function survivingEnemy(attack: GuildWarAttack): EnemyDraft {
  const { enemy } = attack
  if (!enemy) return EMPTY_ENEMY
  return {
    characters: enemy.characters.map((unit) =>
      dead(unit.state)
        ? {
            ...unit,
            state: "killedEarlier" as const,
            healthLeft: unit.healthMax === null ? null : 0,
          }
        : { ...unit, state: null }
    ),
    mow: enemy.mow && { ...enemy.mow, state: null },
    buffs: enemyBuffs(enemy),
    boardId: enemy.boardId,
  }
}

/**
 * The attack a new one most likely continues, for Log attack's "Same enemy as before": the war's
 * latest attack, when it was lost with enemy details noted at the same zone kind and defenders'
 * rarity the new attack is logged at. Undefined otherwise.
 */
export function lostAttackToContinue(
  war: GuildWar | null,
  season: GuildWarSeason | undefined,
  zoneId: string | null,
  rarity: Rarity | undefined
): GuildWarAttack | undefined {
  const last = war?.attacks.at(-1)
  if (!last || last.result !== "lost" || !last.enemy) return undefined
  if (zoneId === null || rarity === undefined) return undefined
  const sameZone =
    zoneKindId(season, last.zoneId) === zoneKindId(season, zoneId)
  return sameZone && last.rarityCap === rarity ? last : undefined
}

/** What a new attack's Log attack dialog starts with: won, the usual outcome, and, linked to the
 *  attack it continues (`enemyFrom`), that attack's surviving enemy. */
export function newAttackDetails(
  enemyFrom: GuildWarAttack | null
): AttackDetails {
  return {
    ...NO_DETAILS,
    result: "won",
    enemy: enemyFrom ? survivingEnemy(enemyFrom) : NO_DETAILS.enemy,
    previousAttackId: enemyFrom?.id ?? null,
  }
}

/** The Health an enemy unit started an attack on: what the attack it continues left it on. Null
 *  when that attack noted none for it, or the attack continues none. */
export function startingHealth(
  attack: GuildWarAttack,
  attacks: readonly GuildWarAttack[],
  unitId: string
): { left: number; max: number } | null {
  if (!attack.previousAttackId) return null
  const previous = attacks.find((entry) => entry.id === attack.previousAttackId)
  const enemy = previous?.enemy
  const unit = [
    ...(enemy?.characters ?? []),
    ...(enemy?.mow ? [enemy.mow] : []),
  ].find((entry) => entry.unitId === unitId)
  if (!unit || unit.healthLeft === null || unit.healthMax === null) return null
  return { left: unit.healthLeft, max: unit.healthMax }
}
