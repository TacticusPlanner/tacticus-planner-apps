import { renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { raidAccessFlags } from "@/entities/guild-raid/performance"

import de from "../../../../../public/locales/de/guildPerformance.json"
import en from "../../../../../public/locales/en/guildPerformance.json"
import es from "../../../../../public/locales/es/guildPerformance.json"
import fr from "../../../../../public/locales/fr/guildPerformance.json"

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

  it("tours Your overview's season, comparison and best hits", () => {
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
      "your-vs-guild",
      "your-best-hits",
    ])
  })

  it("tours Tokens' settings bar, then its tables on desktop and its cards on mobile", () => {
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
      "tokens-settings",
      "tokens-table",
      "tokens-bombs",
    ])
    expect(targets(steps.mobile)).toEqual([
      ...shell,
      "tokens-settings",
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

  it("explains summaries and Not loaded seasons in the season step, on desktop and mobile", () => {
    renderHook(() =>
      useGuildPerformanceTutorial(
        "damage",
        raidAccessFlags("WholeGuild"),
        false
      )
    )
    const steps = useTourPageSteps.mock.lastCall?.[0] as {
      desktop: { target: unknown; content: unknown }[]
      mobile?: { target: unknown; content: unknown }[]
    }
    for (const layout of [steps.desktop, steps.mobile ?? steps.desktop]) {
      const season = layout.find(
        (step) => step.target === '[data-testid="gp-season"]'
      )
      expect(season?.content).toBe("tour.season.content")
    }
    expect(en.tour.season.content).toContain(
      "Older seasons are kept as summaries: totals, averages, PI, best hits and teams, and loops"
    )
    expect(en.tour.season.content).toContain("Not loaded")
    expect(de.tour.season.content).toContain("Nicht geladen")
    expect(es.tour.season.content).toContain("Sin cargar")
    expect(fr.tour.season.content).toContain("Non chargée")
  })
})
