import type { CampaignBattleStorageModel } from "@workspace/game-catalog"
import type { BattleId, Rarity, UnitId } from "@workspace/game-domain"

import type { EventBattlePoints } from "@/features/daily-raids"
import {
  hreRaidPoints,
  MAX_SKULLS,
  maxSkullsTeamPower,
} from "@/entities/hre-mission"
import type { HreCampaignScoring } from "@/entities/hre-mission"
import {
  battleWinChance,
  teamBalanceFactor,
  unitHordeMultiplier,
} from "@/entities/legendary-event"
import type { ClearEstimateConfig } from "@/entities/legendary-event"
import { firstDifference } from "@/shared/lib"

import { bestTeamWithin } from "./by-hand-team"
import { MIN_CHANCE } from "./by-hand-roll"
import type { ByHandSearch } from "./by-hand-roll"
import type { PoweredUnit } from "./hre-battle-points"

type ByHandBattleSource = Pick<
  CampaignBattleStorageModel,
  | "id"
  | "energyCost"
  | "enemyPower"
  | "slots"
  | "alliesFactions"
  | "lightningVictoryTurns"
  | "rarityCap"
  | "enemyLineup"
>

/** Chances in one step of 5 percentage points are too close to tell apart. */
const chanceStep = (chance: number) => Math.round(chance * 20)

/** A battle to play by hand with a team weak enough for the most skulls. */
export type ByHandBattle = {
  battleId: BattleId
  /** Strongest first. */
  team: readonly UnitId[]
  teamPower: number
  /** The team power the most skulls allow. */
  maxPower: number
  /** The chance to win, 0 to 1: the Legendary Event estimate, not fitted to campaigns. */
  chance: number
  /** The points of a Lightning Victory without losses. */
  points: number
  raidPoints: number
  /** What other teams for the battle are rolled from. */
  search: ByHandSearch
}

/**
 * The battles that show fewer than the most skulls against the player's best team, each with their
 * strongest team whose power still keeps the most skulls, when it has a fair chance to win. Safest
 * first (chances within a few percent count as equal), then by the points it adds to a raid.
 */
export function hreByHandBattles({
  battles,
  scoring,
  raids,
  rosterAt,
  equippedOf,
  config,
}: {
  battles: readonly ByHandBattleSource[]
  scoring: HreCampaignScoring
  /** What a raid of each battle pays, and its skulls. */
  raids: EventBattlePoints
  rosterAt: (cap: Rarity | null) => readonly PoweredUnit[]
  /** A character's roster record, for its relics. */
  equippedOf: (unitId: UnitId) => Parameters<typeof unitHordeMultiplier>[2]
  config: ClearEstimateConfig
}): ByHandBattle[] {
  const rows = battles.flatMap((battle): ByHandBattle[] => {
    const raidPoints = raids.pointsByBattleId.get(battle.id)
    const skulls = raids.skullsByBattleId.get(battle.id) ?? MAX_SKULLS
    if (raidPoints === undefined || skulls >= MAX_SKULLS) return []
    const factions = new Set<string>(battle.alliesFactions)
    const maxPower = maxSkullsTeamPower(battle.enemyPower)
    const candidates = rosterAt(battle.rarityCap ?? null)
      .filter((unit) => factions.has(unit.faction))
      .map(({ id, power }) => ({
        id,
        power,
        multiplier: unitHordeMultiplier(config, id, equippedOf(id)),
      }))
    const enemies = {
      power: battle.enemyPower,
      waves: (battle.enemyLineup ?? []).map((wave) => ({
        enemies: wave.flatMap((enemy) =>
          enemy ? [{ ...enemy, count: 1 }] : []
        ),
      })),
    }
    const team = bestTeamWithin(maxPower, battle.slots, candidates, (share) =>
      teamBalanceFactor(share, config.teamBalance)
    )
    const chance = battleWinChance(team, enemies, config)
    if (team.length === 0 || chance === null || chance < MIN_CHANCE) return []
    return [
      {
        battleId: battle.id,
        team: team.map(({ id }) => id),
        teamPower: team.reduce((total, unit) => total + unit.power, 0),
        maxPower,
        chance,
        points: hreRaidPoints(scoring, {
          energyCost: battle.energyCost,
          enemyPower: battle.enemyPower,
          skulls: MAX_SKULLS,
          lightningVictory: battle.lightningVictoryTurns !== null,
        }),
        raidPoints,
        search: {
          slots: battle.slots,
          maxPower,
          candidates,
          chanceOf: (units) => battleWinChance(units, enemies, config) ?? 0,
        },
      },
    ]
  })
  return rows.toSorted((a, b) =>
    firstDifference(
      chanceStep(b.chance) - chanceStep(a.chance),
      b.points - b.raidPoints - (a.points - a.raidPoints)
    )
  )
}
