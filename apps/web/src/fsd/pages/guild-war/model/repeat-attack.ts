import type { Rarity } from "@workspace/game-domain"

import { zoneKindId } from "../lib/season"
import type { GuildWarSeason } from "../lib/season"
import { NO_DETAILS } from "./attack-draft"
import type { AttackDetails } from "./attack-draft"
import { EMPTY_ENEMY } from "./enemy-draft"
import type { EnemyDraft } from "./enemy-draft"
import type { GuildWar, GuildWarAttack } from "./types"

/**
 * The enemy a further attack on the same defenders meets: the earlier attack's enemy without the
 * characters it killed, the survivors' outcome not noted yet (this attack decides it), and the same
 * Machine of War, zone buffs and map. Empty when the earlier attack noted no enemy.
 */
export function survivingEnemy(attack: GuildWarAttack): EnemyDraft {
  const { enemy } = attack
  if (!enemy) return EMPTY_ENEMY
  return {
    characters: enemy.characters
      .filter((unit) => unit.state !== "killed")
      .map((unit) => ({ ...unit, state: null })),
    mow: enemy.mow && { ...enemy.mow, state: null },
    buffIds: [...enemy.buffIds],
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

/** What a new attack's Log attack dialog starts with: won, the usual outcome, and the surviving
 *  enemy of the attack it continues (`enemyFrom`), if any. */
export function newAttackDetails(
  enemyFrom: GuildWarAttack | null
): AttackDetails {
  return {
    ...NO_DETAILS,
    result: "won",
    enemy: enemyFrom ? survivingEnemy(enemyFrom) : NO_DETAILS.enemy,
  }
}
