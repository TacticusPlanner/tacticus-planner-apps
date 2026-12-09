import {
  LEGENDARY_EVENT_LANE_IDS,
  buildLanePointsModel,
  laneReachablePoints,
} from "@/entities/legendary-event"
import type {
  EventUnitChipData,
  LaneProgressView,
  LegendaryEvent,
  LaneReach,
  LegendaryEventLaneId,
  LegendaryEventRun,
} from "@/entities/legendary-event"
import { laneTeams } from "@/features/legendary-event-plan"
import { rankAt, rankIndex } from "@workspace/game-domain"
import type { Rank } from "@workspace/game-domain"

import type { ClearEstimatesViewModel } from "../legendary-event-page.view-model"
import type { LanePotentialsViewModel } from "../lane-potential.view-model"
import { buildTeamCardViewModel, rosterMap } from "../teams/teams.view-model"
import type {
  TeamCardViewModel,
  TeamPowerSource,
  TeamsSectionState,
} from "../teams/teams.view-model"
import { buildEventBoardTable } from "./event-board.view-model"

/** One lane's row of the Overview Teams overview. */
export interface LaneTeamsOverview {
  laneId: LegendaryEventLaneId
  /** Saved teams on the lane, incomplete ones included. */
  teamCount: number
  /** Battles a saved team still has points to earn in: a complete team reaches the battle (its
   *  depth, manual or estimated, is past it) and the battle still holds points for it (defeat-all,
   *  a covered objective, kill score or high score short of the synced progress). */
  battlesToClear: number
  /** The objective the roster reaches furthest (its potential depth, the first on a tie); null
   *  while the potential is loading or unavailable. */
  strongestObjective: ObjectiveDepth | null
  /** The objective the roster reaches least far (its potential depth, the first on a tie); null
   *  while the potential is loading or unavailable. */
  weakestObjective: ObjectiveDepth | null
  /** Per lane objective in catalog order: the roster's characters that fit it. */
  objectiveRoster: ObjectiveRoster[]
}

/** An objective and how far the roster's potential reaches on it. */
export interface ObjectiveDepth {
  index: number
  depth: number
}

/** How the synced roster covers one objective. */
export interface ObjectiveRoster {
  /** The objective's catalog `index`. */
  index: number
  /** Owned characters the lane allows that satisfy the objective. */
  ownedCount: number
  /** The rounded average rank of the strongest five of them (by power, as the Event board lists
   *  them); null when none is owned. */
  averageRank: Rank | null
  /** How many characters the average counts: the strongest five, or fewer when fewer are owned. */
  averagedCount: number
  /** The strongest seven owned characters that fit it (fewer when fewer are owned). */
  topUnits: EventUnitChipData[]
}

/** The Event board's default list length: the strongest seven units per objective, listed in the
 *  chip's popover. */
const TOP_UNITS = 7
/** The average rank counts the strongest five: a team's worth (feedback Dec 9). */
const AVERAGED_UNITS = 5

/** Each objective's owned count, the average rank of its strongest five owned units and its
 *  strongest seven, from the Event board's unit table (strongest owned first). */
export function objectiveRoster(
  columns: readonly {
    objectiveIndexes: readonly number[]
    ownedCount: number
    units: readonly EventUnitChipData[]
  }[]
): ObjectiveRoster[] {
  return columns.map((column) => {
    const topUnits = column.units.slice(
      0,
      Math.min(TOP_UNITS, column.ownedCount)
    )
    const averaged = topUnits.slice(0, AVERAGED_UNITS)
    const ranks = averaged.flatMap((unit) =>
      unit.rank === undefined ? [] : [rankIndex(unit.rank)]
    )
    return {
      index: column.objectiveIndexes[0] ?? 0,
      ownedCount: column.ownedCount,
      averageRank:
        ranks.length === 0
          ? null
          : rankAt(
              Math.round(
                ranks.reduce((sum, rank) => sum + rank, 0) / ranks.length
              )
            ),
      averagedCount: averaged.length,
      topUnits,
    }
  })
}

/** The lane objective whose roster potential depth wins `better` (the first in catalog order on
 *  a tie); null without depths. */
function pickObjective(
  objectives: readonly { index: number }[],
  objectiveDepths: readonly number[],
  better: (depth: number, best: number) => boolean
): ObjectiveDepth | null {
  const ordered = objectives.toSorted((a, b) => a.index - b.index)
  let picked: ObjectiveDepth | null = null
  for (const [column, objective] of ordered.entries()) {
    const depth = objectiveDepths[column]
    if (depth === undefined) continue
    if (picked === null || better(depth, picked.depth)) {
      picked = { index: objective.index, depth }
    }
  }
  return picked
}

/** The lane objective with the lowest roster potential depth, in catalog order on a tie. */
export function weakestObjective(
  objectives: readonly { index: number }[],
  objectiveDepths: readonly number[]
): ObjectiveDepth | null {
  return pickObjective(
    objectives,
    objectiveDepths,
    (depth, best) => depth < best
  )
}

/** The lane objective with the highest roster potential depth, in catalog order on a tie. */
export function strongestObjective(
  objectives: readonly { index: number }[],
  objectiveDepths: readonly number[]
): ObjectiveDepth | null {
  return pickObjective(
    objectives,
    objectiveDepths,
    (depth, best) => depth > best
  )
}

export type TeamsOverviewViewModel =
  | { kind: "hidden" }
  | { kind: "loading" }
  | { kind: "ready"; lanes: LaneTeamsOverview[] }

/** A team card's reach for the reachable points (spec: a team card shows the points it has left
 *  within its depth); null for an incomplete team or one without a depth above 0. */
export function cardReach(
  card: Pick<TeamCardViewModel, "incomplete" | "displayedDepth" | "coverage">
): LaneReach | null {
  if (card.incomplete || card.displayedDepth === null) return null
  if (card.displayedDepth <= 0) return null
  return {
    depth: card.displayedDepth,
    coveredObjectiveIndexes: card.coverage
      .filter((entry) => entry.derived)
      .map((entry) => entry.index),
  }
}

/**
 * The Overview Teams overview (spec: the Overview Teams overview summarises each lane's teams):
 * per lane, how many teams it has, how many battles its teams still have points to earn in (the
 * same depths and coverage the team cards read) and how far the roster reaches on its strongest and weakest objectives. Hidden while signed out or when the plan
 * failed to load (the Teams tab shows that error); loading until the plan, the units and the
 * synced progress are in.
 */
export function buildTeamsOverview({
  event,
  state,
  run,
  estimates,
  progressByLane,
  potentials,
  unitPower = null,
}: {
  event: LegendaryEvent
  state: TeamsSectionState
  /** The power data the Event board orders units by; without it units order by name. */
  unitPower?: TeamPowerSource
  run: LegendaryEventRun
  estimates: ClearEstimatesViewModel
  progressByLane:
    Partial<Record<LegendaryEventLaneId, LaneProgressView>> | undefined
  potentials: LanePotentialsViewModel | undefined
}): TeamsOverviewViewModel {
  if (state.kind === "hidden" || state.kind === "error")
    return { kind: "hidden" }
  if (state.kind === "loading") return { kind: "loading" }
  const rosterById = state.roster ? rosterMap(state.roster) : undefined
  const powerContext =
    unitPower === null || typeof unitPower === "string" ? null : unitPower
  return {
    kind: "ready",
    lanes: LEGENDARY_EVENT_LANE_IDS.map((laneId) => {
      const lane = event[laneId]
      const model = buildLanePointsModel(lane)
      const teams = laneTeams(state.plan, laneId)
      const estimateTeam =
        estimates.kind === "ready" ? estimates.byLane[laneId].team : undefined
      const cards = teams.map((team) =>
        buildTeamCardViewModel(
          team,
          lane,
          state.units,
          state.roster,
          run,
          estimateTeam,
          null,
          rosterById,
          progressByLane?.[laneId],
          model
        )
      )
      const reaches = cards
        .map(cardReach)
        .filter((reach): reach is LaneReach => reach !== null)
      const { perBattle } = laneReachablePoints(
        model,
        progressByLane?.[laneId],
        reaches
      )
      const potential = potentials?.[laneId]
      return {
        laneId,
        teamCount: teams.length,
        battlesToClear: perBattle.filter((points) => points > 0).length,
        strongestObjective:
          potential?.kind === "ready"
            ? strongestObjective(
                lane.unitsRestrictions,
                potential.potential.objectiveDepths
              )
            : null,
        objectiveRoster: rosterById
          ? objectiveRoster(
              buildEventBoardTable(
                lane,
                state.units,
                rosterById,
                powerContext,
                new Set(),
                (unitId) => unitId
              )
            )
          : [],
        weakestObjective:
          potential?.kind === "ready"
            ? weakestObjective(
                lane.unitsRestrictions,
                potential.potential.objectiveDepths
              )
            : null,
      }
    }),
  }
}
