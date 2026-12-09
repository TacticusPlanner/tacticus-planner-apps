import { useMemo } from "react"
import type { EquipmentStorageModel } from "@workspace/game-catalog"

import { useNpcsById } from "@/entities/npc"
import { forcedSummonerIds } from "@/entities/unit"
import { combineReadStates } from "@/shared/lib"
import {
  orEmpty,
  toById,
  useCatalogDataset,
  usePlayerChunk,
} from "@/shared/local-data"
import {
  characterPowerAt,
  npcPowerAt,
  useUnitPowerContext,
} from "@/shared/unit-power"

import type { QuestBattle } from "./quest-battles"
import { questBattlePower } from "./quest-estimates"
import { createQuestPlanner } from "./quest-plan"
import type { QuestBattlePlan } from "./quest-plan"
import { questRankUps } from "./quest-prep"
import type { QuestRankUp } from "./quest-prep"
import type { QuestScoring } from "./quest-score"
import type { QuestTeam } from "./quest-team"

export type QuestPlanViewModel =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | {
      status: "ready"
      /** No synced roster: each team is the featured hero alone. */
      unsynced: boolean
      battles: ReadonlyMap<number, QuestBattlePlan>
      /** The prep list's rank-ups, computed on call (re-plans battles per unit). */
      rankUps: () => QuestRankUp[]
    }

export type QuestTeamViewModel =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "unsynced"; team: QuestTeam }
  | { status: "ready"; team: QuestTeam }

/** One battle's team as the team section shows it. */
export function questTeamView(
  plan: QuestPlanViewModel,
  battleNumber: number | null
): QuestTeamViewModel {
  if (plan.status !== "ready") return plan
  const battle =
    battleNumber === null ? undefined : plan.battles.get(battleNumber)
  if (!battle) return { status: "loading" }
  return plan.unsynced
    ? { status: "unsynced", team: battle.team }
    : { status: "ready", team: battle.team }
}

/**
 * Every battle's suggested team (spec: quest-event-teams) and clear estimates (spec:
 * quest-event-clear-estimates) from the synced roster, every unit's power taken at the battle tier's
 * rarity cap. "Use no summons" leaves out the forced summoners (catalog `summons`), as for HRE teams.
 * Recomputed live from the datasets and never stored.
 */
export function useQuestPlan(input: {
  battles: readonly QuestBattle[]
  featuredCharacterId: string | null
  allowedFactionIds: readonly string[]
  equipment: readonly EquipmentStorageModel[] | undefined
  /** The served quest's scoring; estimates wait for it. */
  scoring: QuestScoring | null
}): QuestPlanViewModel {
  const roster = usePlayerChunk("characters", orEmpty)
  const catalog = useCatalogDataset("characters", toById)
  const unitPower = useUnitPowerContext()
  const npcs = useNpcsById()
  const read = useMemo(
    () => combineReadStates(roster, catalog),
    [roster, catalog]
  )

  const summoners = useMemo(
    () =>
      read.status === "ready"
        ? forcedSummonerIds(read.data[1].values())
        : new Set<string>(),
    [read]
  )

  const {
    battles,
    featuredCharacterId,
    allowedFactionIds,
    equipment,
    scoring,
  } = input
  return useMemo((): QuestPlanViewModel => {
    if (
      read.status === "loading" ||
      unitPower.status === "loading" ||
      npcs.status === "loading"
    ) {
      return { status: "loading" }
    }
    if (read.status === "error") return { status: "error", retry: read.retry }
    const [units, characters] = read.data
    const featured = featuredCharacterId
      ? characters.get(featuredCharacterId)
      : undefined
    if (!featured) return { status: "loading" }
    const context = unitPower.status === "ready" ? unitPower.data : null
    const npcsById = npcs.status === "ready" ? npcs.data : undefined
    const planner = createQuestPlanner({
      units,
      characterOf: (id) => characters.get(id),
      featured,
      powerOf: context
        ? (unitId, values) => characterPowerAt(unitId, values, context)
        : null,
      battlePower: (battle) =>
        context
          ? questBattlePower(
              battle,
              (id) => npcsById?.get(id),
              (id, row) => npcPowerAt(id, row, context)
            )
          : null,
      allowedFactionIds,
      summoners,
      equipment,
      scoring,
    })
    const plans = new Map(
      battles.map((battle) => [battle.number, planner(battle)] as const)
    )
    return {
      status: "ready",
      unsynced: units.length === 0,
      battles: plans,
      rankUps: () =>
        questRankUps({
          battles,
          units,
          plans,
          planner,
          factionOf: (id) => characters.get(id)?.faction,
          allowedFactionIds,
          featuredId: featured.id,
        }),
    }
  }, [
    read,
    unitPower,
    npcs,
    summoners,
    battles,
    featuredCharacterId,
    allowedFactionIds,
    equipment,
    scoring,
  ])
}
