import type { LegendaryEventTeam } from "../model/plan.types"

/** A Legendary Event team needs at least three characters in the game; the reserve does not
 *  count. */
export const MIN_TEAM_MEMBERS = 3

/** The size of a full team, and of every team the planner puts together itself. */
export const SUGGESTION_TEAM_SIZE = 5

/**
 * Whether the team has enough non-reserve members to be played (spec: a stored team below three
 * characters is incomplete). An incomplete team stays listed so it can be fixed or deleted, but
 * every calculation ignores it.
 */
export function isCompleteTeam(
  team: Pick<LegendaryEventTeam, "memberUnitIds">
): boolean {
  return team.memberUnitIds.length >= MIN_TEAM_MEMBERS
}

/** The API's cap on teams in one lane of a plan (`legendaryEventTeamLimitReached` past it). */
export const MAX_TEAMS_PER_LANE = 50
