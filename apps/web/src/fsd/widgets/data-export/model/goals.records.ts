import { Rank, rankAt, rankIndex } from "@workspace/game-domain"

import type {
  GoalConfig,
  GoalDetail,
  GoalKind,
  GoalStatus,
} from "@/entities/goal"
import type { ProjectSummary } from "@/entities/project"

import type { ExportNames } from "./export-names"
import type { ExportUnitKind } from "./collection.records"

export type ExportGoal = {
  goalId: string
  unitKind: ExportUnitKind
  unitId: string
  unitName: string
  goalType: GoalKind
  status: GoalStatus
  /** 1-based place in the account-wide order of active and paused goals; null otherwise. */
  priority: number | null
  /** The start of the target in words of stable ids, e.g. "Diamond1 (3/6)" or "Legendary:RedThreeStars". */
  from: string
  to: string
  /** The goal's target groups as the planner stores them; only the group of its type is set. */
  target: Pick<GoalConfig, "rank" | "progression" | "ability" | "upgrade">
  projectIds: string[]
  projectNames: string[]
  notes: string | null
  createdAt: string
  updatedAt: string
}

/** "Diamond1", or "Diamond1 (3/6)" with upgrades applied; a point-five reads as at least 3 below
 *  Adamantine 1, as the planner counts it. */
function rankWithSlots(index: number, pointFive: boolean, applied: number) {
  const slots =
    pointFive && index < rankIndex(Rank.Adamantine1)
      ? Math.max(applied, 3)
      : Math.max(applied, 0)
  const rank = rankAt(index)
  return slots > 0 ? `${rank} (${slots}/6)` : rank
}

function targetText(goal: GoalDetail): { from: string; to: string } {
  const { rank, progression, ability, upgrade } = goal.config
  switch (goal.goalType) {
    case "Rank":
      return rank
        ? {
            from: rankWithSlots(
              rank.start,
              rank.startPointFive,
              rank.startAppliedUpgrades
            ),
            to: rankWithSlots(
              rank.end,
              rank.endPointFive,
              rank.endAppliedUpgrades
            ),
          }
        : { from: "", to: "" }
    case "Ascension":
      return progression
        ? { from: progression.start, to: progression.end }
        : { from: "", to: "" }
    case "Ability":
      return ability
        ? {
            from: `${ability.activeStart}/${ability.passiveStart}`,
            to: `${ability.activeEnd}/${ability.passiveEnd}`,
          }
        : { from: "", to: "" }
    case "Upgrade":
      return {
        from: "",
        to: (upgrade?.targets ?? [])
          .map((target) => `${target.upgradeId} x${target.quantity}`)
          .join("; "),
      }
    default:
      return { from: "", to: "" }
  }
}

/** The Goals section: every goal (active and archived lists together), in-flight goals first in
 *  priority order as the planner lists them, then the rest. */
export function buildGoals(
  goals: readonly GoalDetail[],
  projects: readonly ProjectSummary[],
  names: ExportNames
): ExportGoal[] {
  const projectNames = new Map(
    projects.map((project) => [project.projectId, project.name])
  )
  const seen = new Set<string>()
  return goals
    .filter((goal) => {
      if (seen.has(goal.goalId)) return false
      seen.add(goal.goalId)
      return true
    })
    .map((goal): ExportGoal => {
      const unitKind: ExportUnitKind =
        goal.entityType === "Mow" ? "mow" : "character"
      return {
        goalId: goal.goalId,
        unitKind,
        unitId: goal.entityId,
        unitName: names.unit(unitKind, goal.entityId),
        goalType: goal.goalType,
        status: goal.status,
        priority: goal.globalPriority,
        ...targetText(goal),
        target: {
          rank: goal.config.rank,
          progression: goal.config.progression,
          ability: goal.config.ability,
          upgrade: goal.config.upgrade,
        },
        projectIds: [...goal.projectIds],
        projectNames: goal.projectIds.map(
          (projectId) => projectNames.get(projectId) ?? projectId
        ),
        notes: goal.notes,
        createdAt: goal.createdAt,
        updatedAt: goal.updatedAt,
      }
    })
}
