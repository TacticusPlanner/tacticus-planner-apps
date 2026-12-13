import {
  highestReleasedRank,
  maxReleasedRankForProgression,
  rankIndex,
  rankOrder,
  rarityOrder,
  rarityRank,
  startingProgression,
} from "@workspace/game-domain"
import type { Rank, Rarity } from "@workspace/game-domain"

import type {
  GuildWarEnemy,
  GuildWarEnemyBuff,
  GuildWarEnemyUnit,
} from "./types"

/** The enemy details as the dialog edits them; empty means none were entered. */
export interface EnemyDraft {
  characters: GuildWarEnemyUnit[]
  mow: GuildWarEnemyUnit | null
  buffs: GuildWarEnemyBuff[]
  boardId: string | null
}

export const EMPTY_ENEMY: EnemyDraft = {
  characters: [],
  mow: null,
  buffs: [],
  boardId: null,
}

/** The most zones one buff can come from (the game ships its values for 15 levels). */
const MAX_BUFF_COUNT = 15

/** An enemy's active buffs with their counts; an attack logged before counts existed lists ids
 *  only, each from one zone. */
export function enemyBuffs(enemy: GuildWarEnemy): GuildWarEnemyBuff[] {
  return enemy.buffs
    ? [...enemy.buffs]
    : (enemy.buffIds ?? []).map((id) => ({ id, count: 1 }))
}

/** The enemy's buffs with one ticked (from one zone) or cleared. */
export function toggleBuff(
  buffs: readonly GuildWarEnemyBuff[],
  id: string,
  on: boolean
): GuildWarEnemyBuff[] {
  const without = buffs.filter((buff) => buff.id !== id)
  return on ? [...without, { id, count: 1 }] : without
}

/** The enemy's buffs with one buff's count changed (it stays ticked). */
export function setBuffCount(
  buffs: readonly GuildWarEnemyBuff[],
  id: string,
  count: number
): GuildWarEnemyBuff[] {
  const clamped = Math.min(Math.max(Math.round(count), 1), MAX_BUFF_COUNT)
  return buffs.map((buff) => (buff.id === id ? { id, count: clamped } : buff))
}

/** The most enemy characters one lineup holds. */
export const MAX_ENEMY_CHARACTERS = 5

/**
 * An enemy unit as it is added: at the defenders' rarity and, for a character, the highest rank that
 * rarity allows (defenders are capped there, and most are at it), and killed. A Machine of War is
 * never killed, so it has no outcome.
 */
export function enemyUnit(
  unitId: string,
  kind: "character" | "mow",
  defenderRarity: Rarity | undefined
): GuildWarEnemyUnit {
  return {
    unitId,
    rarity: defenderRarity ?? null,
    rank:
      kind === "character" && defenderRarity
        ? maxReleasedRankForProgression(startingProgression(defenderRarity))
        : null,
    state: kind === "character" ? "killed" : null,
    healthLeft: null,
    healthMax: null,
  }
}

/** The highest Health an enemy unit's noted Health may be (the API's limit). */
export const MAX_ENEMY_HEALTH = 10_000_000

/** An enemy unit with its Health noted (`left` of `max`), or cleared when either is missing. Left
 *  is kept within 0 and max. */
export function withHealth(
  unit: GuildWarEnemyUnit,
  left: number | null,
  max: number | null
): GuildWarEnemyUnit {
  if (left === null && max === null) {
    return { ...unit, healthLeft: null, healthMax: null }
  }
  const top =
    max === null
      ? null
      : Math.min(Math.max(Math.round(max), 1), MAX_ENEMY_HEALTH)
  const rest = left === null ? null : Math.max(Math.round(left), 0)
  return {
    ...unit,
    healthLeft: rest === null || top === null ? rest : Math.min(rest, top),
    healthMax: top,
  }
}

/** A unit as it is saved: its Health only when both values are noted. */
function health(unit: GuildWarEnemyUnit): GuildWarEnemyUnit {
  const complete = (unit.healthLeft === null) === (unit.healthMax === null)
  return complete ? unit : { ...unit, healthLeft: null, healthMax: null }
}

/** The highest rank a unit at a rarity can have: that rarity's rank cap. */
function rarityMaxRank(rarity: Rarity): Rank {
  return maxReleasedRankForProgression(startingProgression(rarity))
}

/** The rarities an enemy can be noted at: none above the defenders' cap (all without one). */
export function enemyRarities(cap: Rarity | undefined): readonly Rarity[] {
  return cap
    ? rarityOrder.filter((rarity) => rarityRank(rarity) <= rarityRank(cap))
    : rarityOrder
}

/** The ranks an enemy can be noted at: none above the cap of the defenders' rarity, nor of the
 *  enemy's own noted rarity when it is lower. */
export function enemyRanks(
  cap: Rarity | undefined,
  rarity: Rarity | null
): readonly Rank[] {
  const limits = [cap, rarity ?? undefined].filter(
    (entry): entry is Rarity => entry !== undefined
  )
  const top = Math.min(
    ...limits.map((entry) => rankOrder.indexOf(rarityMaxRank(entry))),
    rankIndex(highestReleasedRank)
  )
  return rankOrder.slice(0, top + 1)
}

/** An enemy unit brought within the defenders' cap: a rarity above it drops to it, and a rank
 *  above what the cap and its rarity allow drops to the highest they do. */
function capEnemyUnit(unit: GuildWarEnemyUnit, cap: Rarity): GuildWarEnemyUnit {
  const rarity =
    unit.rarity && rarityRank(unit.rarity) > rarityRank(cap) ? cap : unit.rarity
  if (!unit.rank) return { ...unit, rarity }
  const ranks = enemyRanks(cap, rarity)
  const allowed = ranks.some((rank) => rank === unit.rank)
  return { ...unit, rarity, rank: allowed ? unit.rank : (ranks.at(-1) ?? null) }
}

/** The enemy details within the defenders' cap, so lowering the cap in the dialog lowers the noted
 *  enemies with it. Unchanged without a cap. */
export function capEnemy(
  draft: EnemyDraft,
  cap: Rarity | undefined
): EnemyDraft {
  if (!cap) return draft
  return {
    ...draft,
    characters: draft.characters.map((unit) => capEnemyUnit(unit, cap)),
    mow: draft.mow && capEnemyUnit(draft.mow, cap),
  }
}

/** The enemy an attack was logged with, as the dialog edits it. */
export function enemyDraft(enemy: GuildWarEnemy | null): EnemyDraft {
  return enemy
    ? {
        characters: [...enemy.characters],
        mow: enemy.mow,
        buffs: enemyBuffs(enemy),
        boardId: enemy.boardId,
      }
    : EMPTY_ENEMY
}

/** The draft as the API takes it: null when nothing was entered. */
export function enemyFields(draft: EnemyDraft): GuildWarEnemy | null {
  const empty =
    draft.characters.length === 0 &&
    draft.mow === null &&
    draft.buffs.length === 0 &&
    draft.boardId === null
  if (empty) return null
  return {
    characters: draft.characters.map(health),
    // A Machine of War has no outcome; an older attack may still store one.
    mow: draft.mow && { ...health(draft.mow), state: null },
    buffs: draft.buffs,
    // Kept beside the counts for API versions that read ids only.
    buffIds: draft.buffs.map((buff) => buff.id),
    boardId: draft.boardId,
  }
}
