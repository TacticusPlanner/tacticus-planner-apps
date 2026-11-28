import { useState } from "react"
import type { Rarity } from "@workspace/game-domain"

import { zoneKindId } from "../lib/season"
import type { GuildWarSeason } from "../lib/season"
import { lostAttackToContinue, survivingEnemy } from "./repeat-attack"
import type { EnemyDraft } from "./enemy-draft"
import { EMPTY_ENEMY } from "./enemy-draft"
import type { GuildWar, GuildWarAttack } from "./types"

/**
 * Attack again on the Offense page: the attack being continued (until the next attack is logged
 * or it is cancelled), the enemy a quick Won or Lost logs with (its survivors), and the attack Log
 * attack's "Same enemy as before" starts from: the one repeated, else the war's last attack when it
 * was lost at the page's zone and rarity. The attack repeated counts only while the page still
 * attacks its zone and rarity: once the player picks another, its enemy is not the one met there.
 */
export function useRepeatAttack(
  war: GuildWar | null,
  season: GuildWarSeason | undefined,
  zoneId: string | null,
  rarity: Rarity | undefined
) {
  const [repeatOf, setRepeatOf] = useState<GuildWarAttack | null>(null)
  const repeated =
    repeatOf !== null &&
    zoneId !== null &&
    zoneKindId(season, repeatOf.zoneId) === zoneKindId(season, zoneId) &&
    repeatOf.rarityCap === rarity
      ? repeatOf
      : null
  const quickEnemy: EnemyDraft = repeated
    ? survivingEnemy(repeated)
    : EMPTY_ENEMY
  const enemyFrom =
    repeated ?? lostAttackToContinue(war, season, zoneId, rarity) ?? null
  return {
    repeatOf: repeated,
    quickEnemy,
    enemyFrom,
    start: setRepeatOf,
    clear: () => setRepeatOf(null),
  }
}
