import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { isProgression } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import type { GoalDetail, useGlobalGoalPlan } from "@/entities/goal"
import { estimateGoal } from "@/entities/goal-farming"
import { orEmpty, toByUnitId, usePlayerChunk } from "@/shared/local-data"
import { readyData } from "@/shared/lib"
import type { useGoalCatalog } from "../shared/use-goal-catalog"

import { goalEditMaterials } from "./goal-edit-materials"
import type { useGoalEditAcquisition } from "./use-goal-edit-acquisition"
import type { MythicMaterialSelection } from "../goal-creation-form/use-mythic-material-selection"
import { useProgressionPreview } from "../goal-creation-form/use-progression-preview"
import type { GoalTargetDraft } from "../target-edit/goal-target-edit"
import type { ResourcePreview } from "../../ui/goal-card/card-parts"

/**
 * The previews of the goal's card, from its start to the draft target, computed as the create preview
 * computes them (goal-edit-dialog): Ascension through the same progression preview over the draft's
 * acquisition sources, Rank, Upgrade and Machine-of-War Ability through `estimateGoal` over the
 * materials the draft still needs, counted as the plan would once it is saved: in its place in the
 * priority order (`priorityPosition`), after the goals ranked ahead took their share of the stock. The
 * days count the Mythic-material shop offers the draft uses, as the plan does. A
 * Character Ability goal gets no resource preview (its cost isn't
 * supported, as at creation).
 */
export function useGoalEditEstimate({
  detail,
  target,
  catalog,
  acquisition,
  mythicMaterials,
  dailyEnergy,
  linkedGoalIds,
  priorityPosition,
  plan,
  live,
}: {
  detail: GoalDetail
  target: GoalTargetDraft | null
  linkedGoalIds: readonly string[]
  priorityPosition: number | null
  plan: Pick<
    ReturnType<typeof useGlobalGoalPlan>,
    "inFlight" | "isError" | "loading"
  >
  catalog: ReturnType<typeof useGoalCatalog>
  acquisition: ReturnType<typeof useGoalEditAcquisition>
  mythicMaterials: Pick<MythicMaterialSelection, "materialIds" | "suppliers">
  dailyEnergy: number
  /** The unit's synced state, which the Ascension preview counts from. */
  live: {
    character?: PlayerDataChunkDto<"characters">[number]
    mow?: PlayerDataChunkDto<"mows">[number]
  }
}) {
  const { t } = useTranslation()
  const isAscension = detail.goalType === "Ascension"
  const start = detail.config.progression?.start
  const progressionStart = start && isProgression(start) ? start : undefined
  const progressionPreview = useProgressionPreview({
    entityId: isAscension ? (detail.entityId as never) : undefined,
    entityType: detail.entityType,
    playerEntity: isAscension ? (live.character ?? live.mow) : undefined,
    character:
      detail.entityType === "Character"
        ? catalog.charactersById?.get(detail.entityId)
        : undefined,
    progressionStart: progressionStart ?? "Common:None",
    progressionEnd:
      target?.kind === "Ascension"
        ? target.end
        : (progressionStart ?? "Common:None"),
    ascensionEnabled: isAscension && !!progressionStart,
    unlockEnabled: false,
    plan: acquisition.selection.plan,
    ascensionCostsById: catalog.ascensionCostsById,
    unlockShardCostsById: catalog.unlockShardCostsById,
    battlesById: catalog.battlesById,
    dailyEnergy,
  })

  const charactersRead = usePlayerChunk("characters", toByUnitId)
  const mowsRead = usePlayerChunk("mows", toByUnitId)
  const inventoryRead = usePlayerChunk("inventory-upgrades", orEmpty)
  const reads = [charactersRead, mowsRead, inventoryRead]
  const characters = readyData(charactersRead)
  const mows = readyData(mowsRead)
  const inventoryUpgrades = readyData(inventoryRead)
  const { inFlight } = plan
  // Without the other goals, or the units they are for, the stock left for this one is unknown, so it
  // is never guessed.
  const planMissing =
    plan.isError && inFlight.every((goal) => goal.goalId !== detail.goalId)
  const failed =
    planMissing ||
    catalog.catalogReadError ||
    reads.some((read) => read.status === "error")
  const catalogReady =
    catalog.upgradesReady && !!catalog.charactersById && !!catalog.mowsById

  const result = useMemo(
    () =>
      target &&
      !plan.loading &&
      catalogReady &&
      characters &&
      mows &&
      inventoryUpgrades
        ? goalEditMaterials({
            detail,
            target,
            linkedGoalIds,
            priorityPosition,
            inFlight,
            catalog,
            player: { characters, mows, inventoryUpgrades },
          })
        : undefined,
    [
      detail,
      target,
      linkedGoalIds,
      priorityPosition,
      inFlight,
      plan.loading,
      catalogReady,
      catalog,
      characters,
      mows,
      inventoryUpgrades,
    ]
  )
  const needs = useMemo(
    () => result?.materials.filter((entry) => entry.missing > 0) ?? [],
    [result]
  )
  const { materialIds, suppliers } = mythicMaterials
  // While its shop offers are unknown a Mythic material's days are too, so no line shows.
  const offersMissing =
    !suppliers && needs.some((entry) => materialIds.includes(entry.id))
  const estimate = useMemo(
    () =>
      needs.length > 0 && !offersMissing
        ? estimateGoal({
            needs: needs.map((entry) => ({
              id: entry.id,
              count: entry.missing,
            })),
            upgradesById: catalog.upgradesById,
            battlesById: catalog.battlesById,
            dailyEnergy,
            fewerRaids: catalog.raidSettings.fewerRaids,
            flatSuppliers: suppliers,
          })
        : null,
    [
      needs,
      offersMissing,
      suppliers,
      catalog.upgradesById,
      catalog.battlesById,
      catalog.raidSettings,
      dailyEnergy,
    ]
  )

  const resourcePreview: ResourcePreview | undefined =
    detail.goalType === "Ability" && detail.entityType === "Character"
      ? undefined
      : {
          state: failed
            ? "failed"
            : !catalogReady || (target && !result)
              ? "loading"
              : needs.length === 0
                ? "empty"
                : "content",
          missingUpgrades: needs,
          note:
            detail.status === "Paused"
              ? t("goals.materials.descriptionPaused")
              : result?.coverage === "partial"
                ? t("goals.materials.partlyCovered")
                : undefined,
          emptyText:
            result?.coverage === "full"
              ? t("goals.materials.covered")
              : undefined,
          days: estimate
            ? estimate.status === "Blocked"
              ? t(`goals.estimate.blocked.${estimate.reason}`)
              : t("goals.edit.estimate.days", { days: estimate.days })
            : undefined,
        }

  return { progressionPreview, resourcePreview }
}
