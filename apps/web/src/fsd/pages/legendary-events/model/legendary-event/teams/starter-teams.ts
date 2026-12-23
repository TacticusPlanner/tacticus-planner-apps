import { LEGENDARY_EVENT_LANE_IDS } from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventLaneId,
  TeamSuggestion,
} from "@/entities/legendary-event"
import { defaultTeamName } from "@/features/legendary-event-plan"
import type {
  LegendaryEventPlanActions,
  TeamSuggestionsState,
} from "@/features/legendary-event-plan"

/** One lane's best suggested team, offered on the run tab before the event has any team. */
export interface StarterTeam {
  laneId: LegendaryEventLaneId
  suggestion: TeamSuggestion
}

/** Each lane's first Suggest teams proposal that earns points, in lane order; a lane without one is
 *  left out (nothing in the roster can score there). */
export function starterTeams(
  states: Record<LegendaryEventLaneId, TeamSuggestionsState>
): StarterTeam[] {
  return LEGENDARY_EVENT_LANE_IDS.flatMap((laneId) => {
    const state = states[laneId]
    const suggestion =
      state.kind === "ready"
        ? state.suggestions.find((entry) => entry.gainPoints > 0)
        : undefined
    return suggestion ? [{ laneId, suggestion }] : []
  })
}

/** The lanes `starterTeams` left out, in lane order, so the card can name them. */
export function lanesWithoutStarter(
  starters: readonly StarterTeam[]
): LegendaryEventLaneId[] {
  return LEGENDARY_EVENT_LANE_IDS.filter((laneId) =>
    starters.every((starter) => starter.laneId !== laneId)
  )
}

/** The team Create would save from a proposal: the name the editor would give it, and no depth of
 *  its own, so it follows the clear estimate. */
export function starterTeamDraft(
  { laneId, suggestion }: StarterTeam,
  lane: Pick<LegendaryEvent["alpha"], "unitsRestrictions">,
  labelOf: (
    objective: LegendaryEvent["alpha"]["unitsRestrictions"][number]
  ) => string,
  fallbackName: string
): Parameters<LegendaryEventPlanActions["createTeam"]>[1] {
  const covered = new Set(suggestion.coveredObjectiveIndexes)
  return {
    name: defaultTeamName(
      laneId,
      lane.unitsRestrictions
        .filter((objective) => covered.has(objective.index))
        .toSorted((a, b) => a.index - b.index)
        .map((objective) => labelOf(objective)),
      fallbackName
    ),
    memberUnitIds: [...suggestion.memberUnitIds],
    reserveUnitId: suggestion.reserveUnitId,
    objectiveIndexes: [...suggestion.coveredObjectiveIndexes],
    expectedBattleClears: null,
  }
}

/** Creates every team at once (the plan's write queue sends them one after another) and answers how
 *  many were saved and which lanes got none. A failed or refused write says so itself, in the
 *  queue's toast, but not for which lane. */
export async function createStarterTeams(
  teams: readonly StarterTeam[],
  createTeam: LegendaryEventPlanActions["createTeam"],
  draftOf: (team: StarterTeam) => ReturnType<typeof starterTeamDraft>
): Promise<{ saved: number; failed: LegendaryEventLaneId[] }> {
  const outcomes = await Promise.all(
    teams.map((team) =>
      createTeam(
        team.laneId,
        draftOf(team),
        { estimate: team.suggestion.depth, fromEstimate: true },
        { source: "suggestion", suggestionRank: 1 }
      )
    )
  )
  const failed = teams
    .filter((_, index) => outcomes[index] !== "saved")
    .map((team) => team.laneId)
  return { saved: teams.length - failed.length, failed }
}
