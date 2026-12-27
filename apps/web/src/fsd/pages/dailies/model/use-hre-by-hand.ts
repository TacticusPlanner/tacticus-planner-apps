import { useMemo } from "react"
import type { BattleId, Rarity, UnitId } from "@workspace/game-domain"

import { useHomeScreenEventLocations } from "@/features/daily-raids"
import type {
  DailyRaidLocationViewModel,
  EventBattlePoints,
} from "@/features/daily-raids"
import type { HreCampaignScoring } from "@/entities/hre-mission"
import { useClearEstimateConfig } from "@/entities/legendary-event"
import type { TeamUnitView } from "@/entities/team"
import { orEmpty, useCatalogDataset, usePlayerChunk } from "@/shared/local-data"
import { useUnitPowerContext } from "@/shared/unit-power"

import { hreByHandBattles } from "./hre-by-hand"
import type { ByHandBattle } from "./hre-by-hand"
import type { PoweredUnit } from "./hre-battle-points"

export type HreByHandState =
  | { status: "loading" }
  | { status: "failed" }
  | {
      status: "ready"
      battles: readonly ByHandBattle[]
      unitView: (unitId: UnitId) => TeamUnitView
      locationsByBattleId: ReadonlyMap<BattleId, DailyRaidLocationViewModel>
    }

/** Raids need 3 medals, and so does a team without the campaign's own characters. */
const WON_BATTLES = {
  fewerRaids: false,
  combineGoals: false,
  raidableOnly: true,
}

/** The battles of today's list to play by hand for the most skulls, each with a team from the synced
 *  roster. */
export function useHreByHand(
  scoring: HreCampaignScoring,
  raids: EventBattlePoints,
  rosterAt: (cap: Rarity | null) => readonly PoweredUnit[]
): HreByHandState {
  const locations = useHomeScreenEventLocations(raids, {
    quickFilters: WON_BATTLES,
  })
  const battles = useCatalogDataset("campaign-battles")
  const roster = usePlayerChunk("characters", orEmpty)
  const estimate = useClearEstimateConfig(useUnitPowerContext())
  const listed = locations.status === "ready" ? locations.locations : null
  const locationsByBattleId =
    locations.status === "ready" ? locations.locationsByBattleId : null

  return useMemo((): HreByHandState => {
    if (
      battles.status === "error" ||
      roster.status === "error" ||
      estimate.status === "failed"
    )
      return { status: "failed" }
    if (
      !listed ||
      !locationsByBattleId ||
      battles.status === "loading" ||
      roster.status === "loading" ||
      estimate.status === "loading"
    )
      return { status: "loading" }
    const listedIds = new Set(listed.map(({ battleId }) => battleId))
    const units = new Map(roster.data.map((unit) => [unit.unitId, unit]))
    return {
      status: "ready",
      battles: hreByHandBattles({
        battles: battles.data.filter(({ id }) => listedIds.has(id)),
        scoring,
        raids,
        rosterAt,
        equippedOf: (unitId) => units.get(unitId),
        config: estimate.config,
      }),
      unitView: (unitId) => {
        const unit = units.get(unitId)
        return {
          kind: "character",
          unitId,
          owned: true,
          progression: unit?.progressionIndex,
          rank: unit?.rank,
        }
      },
      locationsByBattleId,
    }
  }, [
    battles,
    roster,
    estimate,
    listed,
    locationsByBattleId,
    scoring,
    raids,
    rosterAt,
  ])
}
