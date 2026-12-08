import { describe, expect, it, vi } from "vitest"

import {
  clearLeaderboardFilters,
  leaderboardActiveFilterCount,
  leaderboardUnitSet,
} from "./leaderboard-filters"

describe("leaderboardActiveFilterCount", () => {
  const base = {
    onlyUnlocked: false,
    onlyInTeams: false,
    teamUnitIds: undefined,
    selectedObjectives: new Set<string>(),
  }

  it("counts each objective and the switches that can apply", () => {
    expect(
      leaderboardActiveFilterCount(
        {
          ...base,
          onlyUnlocked: true,
          onlyInTeams: true,
          teamUnitIds: { alpha: new Set(), beta: new Set(), gamma: new Set() },
          selectedObjectives: new Set(["a", "b"]),
        },
        true
      )
    ).toBe(4)
  })

  it("ignores a switch that cannot apply yet", () => {
    expect(
      leaderboardActiveFilterCount(
        { ...base, onlyUnlocked: true, onlyInTeams: true },
        false
      )
    ).toBe(0)
  })
})

describe("clearLeaderboardFilters", () => {
  it("turns both switches off and drops every objective", () => {
    const state = {
      onOnlyUnlockedChange: vi.fn(),
      onOnlyInTeamsChange: vi.fn(),
      onSelectedObjectivesChange: vi.fn(),
    }
    clearLeaderboardFilters(state)
    expect(state.onOnlyUnlockedChange).toHaveBeenCalledWith(false)
    expect(state.onOnlyInTeamsChange).toHaveBeenCalledWith(false)
    expect(state.onSelectedObjectivesChange).toHaveBeenCalledWith(new Set())
  })
})

describe("leaderboardUnitSet", () => {
  const state = (onlyUnlocked: boolean, onlyInTeams: boolean) => ({
    onlyUnlocked,
    onlyInTeams,
  })

  it("reads the two switches as one Units choice", () => {
    expect(leaderboardUnitSet(state(false, false), true, true)).toBe("all")
    expect(leaderboardUnitSet(state(true, false), true, true)).toBe("unlocked")
    expect(leaderboardUnitSet(state(true, true), true, true)).toBe("inTeams")
  })

  it("falls back to All when the choice's data is missing", () => {
    expect(leaderboardUnitSet(state(true, false), false, true)).toBe("all")
    expect(leaderboardUnitSet(state(false, true), true, false)).toBe("all")
  })
})
