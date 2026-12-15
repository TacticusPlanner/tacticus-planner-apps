import { useCallback, useMemo } from "react"

import { dropRate } from "@/entities/goal-farming"
import {
  toDailyEnergyTiers,
  usePlanningSettings,
} from "@/entities/planning-setting"
import { useGoalCatalog, usePlanItemNeeds } from "@/features/goal-planning"
import { useCatalogDataset } from "@/shared/local-data"

import { energyPriceBs, nodeShardPriceBs } from "./offer-for-you"
import type { ForYouContext } from "./offer-for-you"

/** The list price of energy (the Blackstone shop's refill rate), for a game config with no refill. */
const LIST_ENERGY_BS = 0.5

export type OffersForYouState =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "ready"; context: ForYouContext }

/**
 * What the For you prices read of the signed-in player: the shards their goals need (the plan the
 * Goals pages show), each hero's cheapest shard from the campaign nodes they can raid today, and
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

  const farmShardBs = useCallback(
    (unitId: string) => {
      if (energyBs === undefined) return undefined
      const nodes = (charactersById?.get(unitId)?.shardLocations ?? [])
        .filter((location) => !location.isMythic)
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
            shardNeeds: plan.needs.shards,
            farmShardBs,
            energyBs,
            dailyEnergy: settings.dailyEnergy,
          }
        : null,
    [energyBs, plan.needs.shards, farmShardBs, settings.dailyEnergy]
  )

  if (plan.isError) return { status: "error", retry: plan.retry }
  // A failed campaign read never becomes ready, so it is an error here, not a wait.
  if (catalog.catalogReadError)
    return { status: "error", retry: catalog.retryCatalogReads }
  if (tiersRead.status === "error")
    return { status: "error", retry: tiersRead.retry }
  if (
    settingsLoading ||
    plan.loading ||
    catalog.loading ||
    !catalog.battlesReady ||
    context === null
  )
    return { status: "loading" }
  return { status: "ready", context }
}
