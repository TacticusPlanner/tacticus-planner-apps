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
      "gp-tabs",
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
})
