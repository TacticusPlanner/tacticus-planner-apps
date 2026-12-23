import { useTranslation } from "react-i18next"
import { xpBookIcon } from "@workspace/game-catalog"
import {
  isPredictedAbilityLevel,
  isPredictedRank,
  rarityOrder,
} from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"

import type {
  GoalMaterial,
  GoalMaterialsState,
  GoalRow,
} from "@/features/goal-planning"
import { numberFormat } from "@/shared/lib"
import type { ResourceChip, UnconfirmedReason } from "@/shared/ui"

import { useGoalResourceChips } from "../shared/use-goal-resource-chips"
import type { GoalRowData, GoalRowSources } from "./goal-row-data"

/** What the materials list shows: the base materials to farm, or the upgrades crafted from them. */
export type GoalMaterialsKind = "base" | "crafted"

/** Whether a goal has a materials list: it needs upgrade materials (a Machine of War's abilities do, a
 *  character's only take badges, which its chips already show in full) and isn't reached. */
export function hasMaterialsList(
  row: Pick<GoalRow, "entityType" | "goalType">,
  reached: boolean
): boolean {
  if (reached) return false
  return (
    row.goalType === "Rank" ||
    row.goalType === "Upgrade" ||
    (row.goalType === "Ability" && row.entityType === "Mow")
  )
}

/** Why a goal's materials are the planner's prediction: its target is past what the game has released.
 *  Undefined for a released target. A unit that isn't owned or synced has only its configured target. */
export function predictedTargetReason(
  entityType: GoalRow["entityType"],
  progress: GoalRowData["progress"]
): UnconfirmedReason | undefined {
  const target = progress.kind === "Unknown" ? progress.preview : progress
  if (target?.kind === "Rank")
    return isPredictedRank(target.target) ? "rank" : undefined
  if (target?.kind === "Ability")
    return isPredictedAbilityLevel(
      entityType === "Mow" ? "Mow" : "Character",
      Math.max(target.targetActive, target.targetPassive)
    )
      ? "abilityLevel"
      : undefined
  return undefined
}

export type GoalMaterialGroup = { rarity: Rarity; rows: GoalMaterial[] }

export type GoalMaterialsView = {
  groups: GoalMaterialGroup[]
  /** Materials of the kind the goal holds in full, out of `total`, whatever the filter hides. */
  ready: number
  total: number
}

/** One kind of a goal's materials in rarity groups, highest first; the most missing first in each. */
export function goalMaterialsView(
  materials: readonly GoalMaterial[],
  kind: GoalMaterialsKind,
  missingOnly: boolean
): GoalMaterialsView {
  const all = materials.filter(
    (material) => material.crafted === (kind === "crafted")
  )
  const shown = missingOnly
    ? all.filter((material) => material.missing > 0)
    : all
  return {
    ready: all.filter((material) => material.missing === 0).length,
    total: all.length,
    groups: rarityOrder
      .toReversed()
      .map((rarity) => ({
        rarity,
        rows: shown
          .filter((material) => material.rarity === rarity)
          .toSorted((a, b) =>
            a.missing === b.missing
              ? a.label.localeCompare(b.label)
              : b.missing - a.missing
          ),
      }))
      .filter((group) => group.rows.length > 0),
  }
}

/** The page's per-goal maps, with the level-up XP and gold of a Paused goal: the plan run works those
 *  out for Active goals only. */
export function withPausedLevelNeed(
  goalId: string,
  sources: GoalRowSources,
  state: GoalMaterialsState
): GoalRowSources {
  if (state.status !== "ready" || !state.level) return sources
  const { chargedXp, poolXpAvailable, gold } = state.level
  const metrics = sources.metrics?.get(goalId)
  return {
    ...sources,
    levelChargedXp: new Map([[goalId, chargedXp]]),
    levelPoolXpAvailable: new Map([[goalId, poolXpAvailable]]),
    metrics: metrics?.remaining
      ? new Map([
          [
            goalId,
            {
              ...metrics,
              remaining: { ...metrics.remaining, levelGold: gold },
            },
          ],
        ])
      : sources.metrics,
  }
}

/** Costs of farming, not things the goal consumes: they stay on the goal's row. */
const FARMING_KINDS: ReadonlySet<string> = new Set([
  "energy",
  "onslaughtTokens",
  "shopCurrency",
])

/** What the goal needs besides upgrade materials, as the chips its row shows: XP books, gold, ability
 *  and forge badges, components. */
export function useGoalOtherResources(
  row: Pick<GoalRow, "entityType" | "goalType">,
  data: Pick<GoalRowData, "remaining" | "xpBooks">
): ResourceChip[] {
  const { t, i18n } = useTranslation(["common", "progression"])
  const format = numberFormat(i18n.resolvedLanguage)
  const chips = useGoalResourceChips({
    energy: undefined,
    entityType: row.entityType,
    goalType: row.goalType,
    remaining: data.remaining,
  }).filter((chip) => !FARMING_KINDS.has(chip.kind))
  const books = data.xpBooks
  if (!books) return chips
  return [
    {
      key: "xpBooks",
      kind: "xpBooks",
      icon: xpBookIcon(books.rarity),
      name: t("common:goals.resourceChips.xpBooks", {
        rarity: t(`progression:rarities.${books.rarity}`),
      }),
      pool: { available: books.available, needed: books.needed },
      text: `${format.format(books.available)}/${format.format(books.needed)}`,
    },
    ...chips,
  ]
}
