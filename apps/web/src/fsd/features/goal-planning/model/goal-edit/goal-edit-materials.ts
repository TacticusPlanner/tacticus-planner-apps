import type { UnitId } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import { resolveGoalLinks } from "@/entities/goal"
import type { GoalDetail } from "@/entities/goal"

import { toGoalMaterials, upgradeNeedsBehind } from "../insights/goal-materials"
import type { GoalMaterial, GoalNeedParams } from "../insights/goal-materials"
import type { GoalUpgradeCoverage } from "../insights/plan-upgrade-coverage"
import type { useGoalCatalog } from "../shared/use-goal-catalog"
import {
  goalTargetEditFromDraft,
  isValidUpgradeQuantity,
} from "../target-edit/goal-target-edit"
import type { GoalTargetDraft } from "../target-edit/goal-target-edit"

type Catalog = Pick<
  ReturnType<typeof useGoalCatalog>,
  | "ascensionCostsById"
  | "charactersById"
  | "getCharacter"
  | "mowsById"
  | "unlockShardCostsById"
  | "upgradesById"
>

/** The synced roster and stock the figures are worked out from; empty when nothing has synced. */
export type GoalEditPlayerData = {
  characters: ReadonlyMap<string, PlayerDataChunkDto<"characters">[number]>
  mows: ReadonlyMap<string, PlayerDataChunkDto<"mows">[number]>
  inventoryUpgrades: PlayerDataChunkDto<"inventory-upgrades">
}

export type GoalEditMaterials = {
  /** The base materials the draft needs, with the share of the stock that goes to it. */
  materials: GoalMaterial[]
  /** Goals ranked ahead for the same unit already cover some or all of its upgrades. */
  coverage: GoalUpgradeCoverage | undefined
}

/** The kinds that take upgrade materials; Unlock and Ascension goals only take shards and orbs. */
const spendsUpgrades = ({ goalType }: Pick<GoalDetail, "goalType">) =>
  goalType === "Rank" || goalType === "Upgrade" || goalType === "Ability"

/** The goal as it would be saved: the draft's target and links over the loaded goal. */
function draftGoal(
  detail: GoalDetail,
  target: GoalTargetDraft,
  linkedGoalIds: readonly string[]
): GoalDetail {
  const edit = goalTargetEditFromDraft(target)
  const { rank, ability, upgrade } = detail.config
  return {
    ...detail,
    linkedGoalIds: [...linkedGoalIds],
    config: {
      ...detail.config,
      rank: rank && { ...rank, ...edit.rank },
      ability: ability && { ...ability, ...edit.ability },
      upgrade:
        target.kind === "Upgrade"
          ? {
              rankRange: target.rankRange,
              activeRange: target.activeRange,
              passiveRange: target.passiveRange,
              // A quantity being typed can be empty or out of bounds; its row says so.
              targets: target.targets.filter((entry) =>
                isValidUpgradeQuantity(entry.quantity)
              ),
            }
          : upgrade,
    },
  }
}

/**
 * What the draft of a Rank, Upgrade or Machine-of-War Ability goal still needs, counted the way the
 * plan would once it is saved: from where the unit is now, with the stock given to the goals in
 * priority order, so a piece a goal ranked ahead uses never counts twice. A Paused goal is outside the
 * plan and is worked out alone against the whole stock. `inFlight` is the account's order; the draft
 * takes `priorityPosition` (1-based) in it, or the last place while it has none.
 */
export function goalEditMaterials({
  detail,
  target,
  linkedGoalIds,
  priorityPosition,
  inFlight,
  catalog,
  player,
}: {
  detail: GoalDetail
  target: GoalTargetDraft
  linkedGoalIds: readonly string[]
  priorityPosition: number | null
  inFlight: readonly GoalDetail[]
  catalog: Catalog
  player: GoalEditPlayerData
}): GoalEditMaterials {
  if (!spendsUpgrades(detail)) return { materials: [], coverage: undefined }
  const others = inFlight.filter((goal) => goal.goalId !== detail.goalId)
  const index = priorityPosition === null ? others.length : priorityPosition - 1
  const draft = draftGoal(detail, target, linkedGoalIds)
  const ordered = resolveGoalLinks(others.toSpliced(index, 0, draft))
  const needParams = (goal: GoalDetail): GoalNeedParams => ({
    detail: goal,
    character: catalog.getCharacter(goal.entityId as UnitId),
    characterView: catalog.charactersById?.get(goal.entityId),
    mow: catalog.mowsById?.get(goal.entityId),
    playerCharacter: player.characters.get(goal.entityId),
    playerMow: player.mows.get(goal.entityId),
    // Shards never come out of the upgrade stock.
    inventoryShard: undefined,
    upgradesById: catalog.upgradesById,
    ascensionCostsById: catalog.ascensionCostsById ?? new Map(),
    unlockShardCostsById: catalog.unlockShardCostsById ?? new Map(),
  })
  const position = ordered.findIndex((goal) => goal.goalId === detail.goalId)
  const ahead =
    detail.status === "Active"
      ? ordered
          .slice(0, position)
          .filter((goal) => goal.status === "Active" && spendsUpgrades(goal))
      : []
  const { needs, coverage } = upgradeNeedsBehind(
    ahead.map(needParams),
    needParams(ordered[position] ?? draft),
    player.inventoryUpgrades
  )
  return {
    materials: toGoalMaterials(
      needs,
      catalog.upgradesById,
      player.inventoryUpgrades,
      // The card shows the names in the player's language.
      (_id, label) => label
    ).filter((material) => !material.crafted),
    coverage,
  }
}
