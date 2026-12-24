import { useCallback, useMemo } from "react"

import { dropRate, useLevelRules } from "@/entities/goal-farming"
import {
  toDailyEnergyTiers,
  usePlanningSettings,
} from "@/entities/planning-setting"
import { useGoalCatalog, usePlanItemNeeds } from "@/features/goal-planning"
import { useCatalogDataset, usePlayerChunk } from "@/shared/local-data"
import type { FarmLocation } from "@/shared/lib"

import { energyPriceBs, needAmounts, nodeShardPriceBs } from "./offer-for-you"
import type { ForYouContext } from "./offer-for-you"

/** The list price of energy (the Blackstone shop's refill rate), for a game config with no refill. */
const LIST_ENERGY_BS = 0.5

const toUnitIds = (units: readonly { unitId: string }[] | null) =>
  (units ?? []).map((unit) => unit.unitId)

export type OffersForYouState =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "ready"; context: ForYouContext }

/**
 * What the For you prices read of the signed-in player: what their goals still need (the plan the
 * Goals pages show), the heroes they have, each hero's cheapest shard from the campaign nodes they can raid today, and
 * energy at the price of their Daily energy setting's last refill.
 */
export function useOffersForYou(): OffersForYouState {
  const { settings, loading: settingsLoading } = usePlanningSettings()
  const tiersRead = useCatalogDataset("global-values", toDailyEnergyTiers)
  const plan = usePlanItemNeeds()
  const catalog = useGoalCatalog()
  // A game config with no Daily energy tiers (or no refill) prices energy at the list rate.
  const energyBs =
    tiersRead.status === "ready"
      ? tiersRead.data === null
        ? LIST_ENERGY_BS
        : (energyPriceBs(tiersRead.data, settings.dailyEnergy) ??
          LIST_ENERGY_BS)
      : undefined
  const { charactersById, battlesById } = catalog
  const levelRules = useLevelRules()
  const heroes = usePlayerChunk("characters", toUnitIds)
  const mows = usePlayerChunk("mows", toUnitIds)
  const heroIds = heroes.status === "ready" ? heroes.data : undefined
  const mowIds = mows.status === "ready" ? mows.data : undefined

  const farmShardBs = useCallback(
    (unitId: string) => {
      if (energyBs === undefined) return undefined
      const nodes = (charactersById?.get(unitId)?.shardLocations ?? [])
        .filter(
          (location: FarmLocation) => !location.isMythic && !location.excluded
        )
        .flatMap((location) => {
          const battle = battlesById.get(location.battleId)
          return battle
            ? [{ energyCost: battle.energyCost, rate: dropRate(location) }]
            : []
        })
      return nodeShardPriceBs(nodes, energyBs)
    },
    [charactersById, battlesById, energyBs]
  )

  const context = useMemo<ForYouContext | null>(
    () =>
      energyBs !== undefined
        ? {
            needs: needAmounts(plan.needs),
            bookXp: new Map(
              Object.entries(levelRules?.xpBooks ?? {}).map(
                ([rarity, book]) => [rarity, book.xp]
              )
            ),
            ownedUnits: new Set([...(heroIds ?? []), ...(mowIds ?? [])]),
            farmShardBs,
            energyBs,
            dailyEnergy: settings.dailyEnergy,
          }
        : null,
    [
      energyBs,
      plan.needs,
      levelRules,
      heroIds,
      mowIds,
      farmShardBs,
      settings.dailyEnergy,
    ]
  )

  if (plan.isError) return { status: "error", retry: plan.retry }
  // A failed campaign read never becomes ready, so it is an error here, not a wait.
  if (catalog.catalogReadError)
    return { status: "error", retry: catalog.retryCatalogReads }
  if (tiersRead.status === "error")
    return { status: "error", retry: tiersRead.retry }
  if (
    settingsLoading ||
    heroes.status === "loading" ||
    mows.status === "loading" ||
    plan.loading ||
    catalog.loading ||
    !catalog.battlesReady ||
    context === null
  )
    return { status: "loading" }
  return { status: "ready", context }
}
