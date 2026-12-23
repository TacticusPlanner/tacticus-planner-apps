import { renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { raidAccessFlags } from "@/entities/guild-raid/performance"

const useTourPageSteps = vi.hoisted(() => vi.fn())
vi.mock("@/shared/tour", () => ({ useTourPageSteps }))
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

import { useGuildPerformanceTutorial } from "./guild-performance.tutorial"

const targets = (steps: { target: unknown }[]) =>
  steps.map((step) =>
    String(step.target).replace(/^\[data-testid="(.*)"\]$/, "$1")
  )

describe("useGuildPerformanceTutorial", () => {
  it("tours the shell, then the open tab, with Refresh for leaders only", () => {
    renderHook(() =>
      useGuildPerformanceTutorial("loops", raidAccessFlags("WholeGuild"), true)
    )
    const leader = useTourPageSteps.mock.lastCall?.[0] as {
      desktop: { target: unknown }[]
      mobile: { target: unknown }[]
    }

    expect(targets(leader.desktop)).toEqual([
      "gp-season",
      "gp-filters",
      "gp-access",
      "gp-refresh",
      "gp-loops-metric",
      "gp-loops-scale",
      "gp-loops-card",
      "gp-loops-summary",
    ])
    expect(targets(leader.mobile)).not.toContain("gp-loops-scale")

    renderHook(() =>
      useGuildPerformanceTutorial("damage", raidAccessFlags("Own"), false)
    )
    const member = useTourPageSteps.mock.lastCall?.[0] as {
      desktop: { target: unknown }[]
    }
    expect(targets(member.desktop)).not.toContain("gp-refresh")
    // Own hits only sees no totals line, so its step is left out.
    expect(targets(member.desktop)).not.toContain("gp-dmg-totals")
  })

  it("tours Performance's picks, charts and breakdown at Whole guild, and a member's scale alone", () => {
    type Steps = {
      desktop: { target: unknown }[]
      mobile: { target: unknown }[]
    }
    const shell = ["gp-season", "gp-filters", "gp-access"]

    renderHook(() =>
      useGuildPerformanceTutorial(
        "performance",
        raidAccessFlags("WholeGuild"),
        false
      )
    )
    const leader = useTourPageSteps.mock.lastCall?.[0] as Steps
    expect(targets(leader.desktop)).toEqual([
      ...shell,
      "performance-player-select",
      "gp-filters",
      "performance-charts",
      "performance-breakdown",
    ])
    expect(targets(leader.mobile)).toEqual(targets(leader.desktop))

    renderHook(() =>
      useGuildPerformanceTutorial(
        "performance",
        raidAccessFlags("OwnAndAggregates"),
        false
      )
    )
    const member = useTourPageSteps.mock.lastCall?.[0] as Steps
    expect(targets(member.desktop)).toEqual([...shell, "performance-charts"])
  })

  it("tours Your overview's season, Right now, comparison and best hits", () => {
    renderHook(() =>
      useGuildPerformanceTutorial(
        "yourOverview",
        raidAccessFlags("OwnAndAggregates"),
        false
      )
    )
    const member = useTourPageSteps.mock.lastCall?.[0] as {
      desktop: { target: unknown }[]
    }
    expect(targets(member.desktop)).toEqual([
      "gp-season",
      "gp-filters",
      "gp-access",
      "your-season",
      "your-right-now",
      "your-guild-now",
      "your-vs-guild",
      "your-best-hits",
    ])
  })

  it("tours Tokens' settings button, then its tables on desktop and its cards on mobile", () => {
    renderHook(() =>
      useGuildPerformanceTutorial("tokens", raidAccessFlags("WholeGuild"), true)
    )
    const steps = useTourPageSteps.mock.lastCall?.[0] as {
      desktop: { target: unknown }[]
      mobile: { target: unknown }[]
    }
    const shell = ["gp-season", "gp-filters", "gp-access", "gp-refresh"]
    expect(targets(steps.desktop)).toEqual([
      ...shell,
      "gp-settings",
      "tokens-table",
      "tokens-bombs",
    ])
    expect(targets(steps.mobile)).toEqual([
      ...shell,
      "gp-settings",
      "tokens-cards",
    ])
    // Tokens' own targets are missing while it loads, or without a season: every one of their steps is optional.
    for (const form of [steps.desktop, steps.mobile]) {
      const tokensSteps = (
        form as { target: unknown; data?: { optional?: boolean } }[]
      ).slice(shell.length)
      expect(tokensSteps.every((step) => step.data?.optional)).toBe(true)
    }
  })

  const shell = ["gp-season", "gp-filters", "gp-access"]
  const pageSteps = (
    page: "overview" | "history" | "yourOverview",
    access: Parameters<typeof raidAccessFlags>[0]
  ) => {
    renderHook(() =>
      useGuildPerformanceTutorial(page, raidAccessFlags(access), false)
    )
    const steps = useTourPageSteps.mock.lastCall?.[0] as Record<
      "desktop" | "mobile",
      { target: unknown; data?: { optional?: boolean } }[]
    >
    // Every step of a page can miss its target (loading, no row, no comps), so the tour may skip each.
    for (const form of [steps.desktop, steps.mobile]) {
      expect(
        form.slice(shell.length).every((step) => step.data?.optional)
      ).toBe(true)
    }
    return {
      desktop: targets(steps.desktop).slice(shell.length),
      mobile: targets(steps.mobile).slice(shell.length),
    }
  }

  it("tours the guild's totals on Your overview where the level has them", () => {
    expect(pageSteps("yourOverview", "OwnAndAggregates").desktop).toEqual([
      "your-season",
      "your-right-now",
      "your-guild-now",
      "your-vs-guild",
      "your-best-hits",
    ])
    expect(pageSteps("yourOverview", "Own").mobile).not.toContain(
      "your-guild-now"
    )
  })

  it("tours the Overview's boss, tiles, comps and roster, with comps at Whole guild only", () => {
    expect(pageSteps("overview", "WholeGuild")).toEqual({
      desktop: [
        "overview-boss",
        "readiness-tiles",
        "readiness-hide",
        "overview-comps",
        "readiness-table",
      ],
      mobile: [
        "overview-boss",
        "readiness-tiles",
        "readiness-hide",
        "overview-comps",
        "readiness-list",
      ],
    })
    expect(pageSteps("overview", "OwnAndAggregates").desktop).not.toContain(
      "overview-comps"
    )
  })

  it("tours History's chart, player and table, with the player at Whole guild only", () => {
    const leader = ["history-chart", "history-player", "history-table"]
    expect(pageSteps("history", "WholeGuild")).toEqual({
      desktop: leader,
      mobile: leader,
    })
    const member = ["history-chart", "history-table"]
    expect(pageSteps("history", "OwnAndAggregates")).toEqual({
      desktop: member,
      mobile: member,
    })
  })
})
