import type { LeaderboardControlsState } from "../legendary-event-page.view-model"

/**
 * The leaderboard filters that are on: "Only unlocked" (while the roster is known), "Only in my
 * teams" (while the plan is available) and each picked objective. Deduct scored points and Goals
 * Preview change what a row shows, not which rows are listed, so they are not counted.
 */
export function leaderboardActiveFilterCount(
  state: Pick<
    LeaderboardControlsState,
    "onlyUnlocked" | "onlyInTeams" | "teamUnitIds" | "selectedObjectives"
  >,
  rosterAvailable: boolean
): number {
  return (
    state.selectedObjectives.size +
    (rosterAvailable && state.onlyUnlocked ? 1 : 0) +
    (state.teamUnitIds !== undefined && state.onlyInTeams ? 1 : 0)
  )
}

/** Turns every counted filter off ("Clear filters" in the panel and in the empty list). */
export function clearLeaderboardFilters(
  state: Pick<
    LeaderboardControlsState,
    | "onOnlyUnlockedChange"
    | "onOnlyInTeamsChange"
    | "onSelectedObjectivesChange"
  >
): void {
  state.onOnlyUnlockedChange(false)
  state.onOnlyInTeamsChange(false)
  state.onSelectedObjectivesChange(new Set())
}

/** The Units choice the leaderboard shows (All / Unlocked / In teams, the Master table's words): a
 *  choice whose data is missing reads as All. */
export type LeaderboardUnitSet = "all" | "unlocked" | "inTeams"

export function leaderboardUnitSet(
  state: Pick<LeaderboardControlsState, "onlyUnlocked" | "onlyInTeams">,
  rosterAvailable: boolean,
  teamsAvailable: boolean
): LeaderboardUnitSet {
  if (teamsAvailable && state.onlyInTeams) return "inTeams"
  if (rosterAvailable && state.onlyUnlocked) return "unlocked"
  return "all"
}

/** Picking a Units option sets the two switches behind it. */
export function applyLeaderboardUnitSet(
  state: Pick<
    LeaderboardControlsState,
    "onOnlyUnlockedChange" | "onOnlyInTeamsChange"
  >,
  set: LeaderboardUnitSet
): void {
  state.onOnlyUnlockedChange(set === "unlocked")
  state.onOnlyInTeamsChange(set === "inTeams")
}
