import {
  LEGENDARY_EVENT_LANE_IDS,
  eventUnitChipData,
  isCompleteTeam,
  teamDepthForRun,
  teamEffectiveDepth,
} from "@/entities/legendary-event"
import type {
  BattleProgressView,
  ClearEstimate,
  EventUnitChipData,
  LaneProgressView,
  LegendaryEventLaneId,
  LegendaryEventPlan,
  LegendaryEventRosterUnit,
  LegendaryEventRun,
  LegendaryEventTeam,
} from "@/entities/legendary-event"
import { laneTeams } from "@/features/legendary-event-plan"

import type { ProgressGridViewModel } from "../legendary-event-page.view-model"
import { rosterMap } from "../teams/teams.view-model"
import type { TeamsSectionState } from "../teams/teams.view-model"

/** One team as the share image shows it: its members and reserve with their rank, rarity, stars
 *  and ability levels, the objectives it covers and how deep it clears this run. */
export interface ShareTeamViewModel {
  id: string
  name: string
  members: EventUnitChipData[]
  reserve: EventUnitChipData | null
  /** The covered lane objectives' catalog `index`es, ascending. */
  objectiveIndexes: readonly number[]
  /** The current run's manual depth, else the clear estimate; null when neither exists, and for
   *  an incomplete team (fewer than three members), as on its card. */
  depth: number | null
}

export interface ShareLaneProgressViewModel {
  pointsEarned: number
  maxPoints: number
  completeBattles: number
  /** Every battle in battle order: a fully cleared battle stays in its place (unlike the run tab's
   *  grid, which moves cleared battles below a divider). */
  battles: BattleProgressView[]
}

export interface ShareLaneViewModel {
  laneId: LegendaryEventLaneId
  /** Null when the lane has no synced record (no progress, or the read failed). */
  progress: ShareLaneProgressViewModel | null
  teams: ShareTeamViewModel[]
}

/** What the share image can show: every lane in lane order. */
export interface ShareImageViewModel {
  lanes: ShareLaneViewModel[]
  /** The event's points over every synced lane; null without synced progress. */
  pointsEarned: number | null
  hasProgress: boolean
  hasTeams: boolean
}

/** The saved plan and what its cards read, when the Teams section's data is ready. */
export interface ShareTeamsSource {
  plan: Pick<LegendaryEventPlan, "teams">
  roster: readonly LegendaryEventRosterUnit[] | undefined
  run: LegendaryEventRun
  /** The lane's clear estimate for a team's members; absent while estimates are unavailable. */
  estimateTeam?: (
    laneId: LegendaryEventLaneId,
    memberUnitIds: readonly string[]
  ) => ClearEstimate | null
  /** The team's display name (a stored name, else its objectives or "Team N"). */
  nameOf: (
    team: LegendaryEventTeam,
    laneTeams: readonly LegendaryEventTeam[]
  ) => string
}

function shareLaneProgress(
  progress: LaneProgressView | undefined
): ShareLaneProgressViewModel | null {
  if (progress?.status !== "synced") return null
  return {
    pointsEarned: progress.pointsEarned,
    maxPoints: progress.maxPoints,
    completeBattles: progress.completeBattles,
    battles: progress.battles.toSorted((a, b) => a.index - b.index),
  }
}

/**
 * The share image's data (spec: legendary-event-share-image): each lane's synced progress with its
 * battles in battle order, and its saved teams in stored order. `progressByLane` is undefined while
 * the synced progress is unavailable; `teams` while the plan is.
 */
export function buildShareImage({
  progressByLane,
  teams,
}: {
  progressByLane:
    Partial<Record<LegendaryEventLaneId, LaneProgressView>> | undefined
  teams: ShareTeamsSource | undefined
}): ShareImageViewModel {
  const rosterById = teams?.roster ? rosterMap(teams.roster) : undefined
  const chip = (unitId: string) => eventUnitChipData(unitId, rosterById)
  const lanes = LEGENDARY_EVENT_LANE_IDS.map((laneId): ShareLaneViewModel => {
    const saved = teams ? laneTeams(teams.plan, laneId) : []
    return {
      laneId,
      progress: shareLaneProgress(progressByLane?.[laneId]),
      teams: saved.map((team) => {
        const complete = isCompleteTeam(team)
        const manual =
          teams && teamDepthForRun(team, teams.run)?.expectedBattleClears
        const estimate = complete
          ? (teams?.estimateTeam?.(laneId, team.memberUnitIds) ?? null)
          : null
        return {
          id: team.id,
          name: teams ? teams.nameOf(team, saved) : team.name,
          members: team.memberUnitIds.map(chip),
          reserve: team.reserveUnitId ? chip(team.reserveUnitId) : null,
          objectiveIndexes: team.objectiveIndexes.toSorted((a, b) => a - b),
          depth: complete ? teamEffectiveDepth(manual ?? null, estimate) : null,
        }
      }),
    }
  })
  const synced = lanes.flatMap((lane) => (lane.progress ? [lane.progress] : []))
  return {
    lanes,
    pointsEarned:
      synced.length > 0
        ? synced.reduce((sum, lane) => sum + lane.pointsEarned, 0)
        : null,
    hasProgress: synced.length > 0,
    hasTeams: lanes.some((lane) => lane.teams.length > 0),
  }
}

/** The event page offers the share image once there is something to show: a synced lane or a
 *  saved team. */
export function hasShareImageContent(
  progressGrid: ProgressGridViewModel,
  teams: TeamsSectionState
): boolean {
  const synced =
    progressGrid.kind === "ready" &&
    LEGENDARY_EVENT_LANE_IDS.some(
      (laneId) => progressGrid.lanes[laneId].status === "synced"
    )
  return synced || (teams.kind === "ready" && teams.plan.teams.length > 0)
}
