import { renderHook } from "@testing-library/react"
import type { Step as JoyrideStep } from "react-joyride"
import { describe, expect, it, vi } from "vitest"

import { withoutMissingOptionalSteps } from "@/shared/tour"

import { useGuildTutorial } from "./guild.tutorial"

const register = vi.fn()

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => `localized:${key}` }),
}))
vi.mock("@/shared/tour", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/tour")>()),
  useTourPageSteps: (steps: unknown) => register(steps),
}))

type Step = {
  target: string
  title: string
  content: string
  data?: { optional?: boolean }
}
type Steps = { desktop: Step[]; mobile: Step[] }
const lastSteps = () => register.mock.lastCall?.[0] as Steps
const targets = (steps: Step[]) => steps.map((step) => step.target)

/** Leaves only these test ids on the page, for the tour's missing-target filter. */
function onPage(...testIds: string[]) {
  document.body.replaceChildren(
    ...testIds.map((testId) => {
      const element = document.createElement("div")
      element.dataset.testid = testId
      return element
    })
  )
}
const shown = (steps: Step[]) =>
  targets(withoutMissingOptionalSteps(steps as JoyrideStep[]) as Step[])
const optional = (steps: Step[]) =>
  steps.filter((step) => step.data?.optional).map((step) => step.target)

describe("useGuildTutorial", () => {
  it("covers the summary, the actions and the member table or cards on Members", () => {
    renderHook(() => useGuildTutorial("members"))
    const steps = lastSteps()
    expect(targets(steps.desktop)).toEqual([
      '[data-testid="guild-summary"]',
      '[data-testid="guild-toolbar"]',
      '[data-testid="guild-members-table"]',
    ])
    expect(targets(steps.mobile).at(-1)).toBe(
      '[data-testid="guild-members-cards"]'
    )
    expect(optional(steps.desktop)).toEqual([
      '[data-testid="guild-toolbar"]',
      '[data-testid="guild-members-table"]',
    ])
  })

  it("covers the Players table or cards and the Guild API key card on General", () => {
    renderHook(() => useGuildTutorial("settingsGeneral"))
    const steps = lastSteps()
    expect(targets(steps.desktop)).toEqual([
      '[data-testid="guild-summary"]',
      '[data-testid="guild-toolbar"]',
      '[data-testid="guild-players-table"]',
      '[data-testid="guild-settings-api-key"]',
    ])
    expect(targets(steps.mobile)).toEqual([
      '[data-testid="guild-summary"]',
      '[data-testid="guild-toolbar"]',
      '[data-testid="guild-players-cards"]',
      '[data-testid="guild-settings-api-key"]',
    ])
    expect(steps.desktop[2]?.title).toBe(
      "localized:tour.guild.steps.players.title"
    )
    expect(steps.desktop.at(-1)?.title).toBe(
      "localized:tour.guild.steps.apiKey.title"
    )
  })

  it("covers raid access and defaults on Raid, and readiness on Personal", () => {
    renderHook(() => useGuildTutorial("settingsRaid"))
    const raid = lastSteps()
    expect(targets(raid.desktop)).toEqual([
      '[data-testid="guild-summary"]',
      '[data-testid="guild-toolbar"]',
      '[data-testid="guild-raid-access"]',
      '[data-testid="guild-raid-defaults"]',
    ])
    expect(targets(raid.mobile)).toEqual(targets(raid.desktop))
    expect(raid.mobile[3]?.title).toBe(
      "localized:tour.guild.steps.raidDefaults.title"
    )

    renderHook(() => useGuildTutorial("settingsPersonal"))
    const personal = lastSteps()
    expect(targets(personal.desktop)).toEqual([
      '[data-testid="guild-summary"]',
      '[data-testid="guild-toolbar"]',
      '[data-testid="guild-raid-readiness"]',
    ])
    expect(personal.desktop.at(-1)?.title).toBe(
      "localized:tour.guild.steps.raidReadiness.title"
    )
  })

  it("shows a Leader the Raid defaults step", () => {
    renderHook(() => useGuildTutorial("settingsRaid"))
    const steps = lastSteps()

    onPage(
      "guild-summary",
      "guild-toolbar",
      "guild-raid-access",
      "guild-raid-defaults"
    )
    for (const form of [steps.desktop, steps.mobile]) {
      expect(shown(form)).toContain('[data-testid="guild-raid-defaults"]')
    }
  })

  it("visits the Tokens card's three sections on desktop and mobile", () => {
    renderHook(() => useGuildTutorial("settingsTokens"))
    const steps = lastSteps()

    onPage(
      "guild-summary",
      "guild-toolbar",
      "guild-raid-tokens-per-season",
      "guild-raid-tokens-bands",
      "guild-raid-tokens-personal"
    )
    for (const form of [steps.desktop, steps.mobile]) {
      expect(shown(form)).toEqual([
        '[data-testid="guild-summary"]',
        '[data-testid="guild-toolbar"]',
        '[data-testid="guild-raid-tokens-per-season"]',
        '[data-testid="guild-raid-tokens-bands"]',
        '[data-testid="guild-raid-tokens-personal"]',
      ])
    }
    expect(steps.desktop.at(-1)?.title).toBe(
      "localized:tour.guild.steps.tokensPersonal.title"
    )
  })

  it("leaves the Tokens card's steps out while the card is loading or failed", () => {
    renderHook(() => useGuildTutorial("settingsTokens"))
    const steps = lastSteps()

    onPage("guild-summary", "guild-toolbar")
    for (const form of [steps.desktop, steps.mobile]) {
      expect(shown(form)).toEqual([
        '[data-testid="guild-summary"]',
        '[data-testid="guild-toolbar"]',
      ])
    }
  })

  it("skips the Players and Raid defaults steps for a caller who cannot manage members", () => {
    renderHook(() => useGuildTutorial("settingsGeneral"))
    const general = lastSteps()
    onPage("guild-summary", "guild-settings-api-key")
    expect(shown(general.desktop)).toEqual([
      '[data-testid="guild-summary"]',
      '[data-testid="guild-settings-api-key"]',
    ])
    expect(shown(general.mobile)).toEqual(shown(general.desktop))

    renderHook(() => useGuildTutorial("settingsRaid"))
    const raid = lastSteps()
    onPage("guild-summary", "guild-raid-access")
    expect(shown(raid.desktop)).toEqual([
      '[data-testid="guild-summary"]',
      '[data-testid="guild-raid-access"]',
    ])
  })

  it("skips the actions for a member and the member list for an empty guild, keeping the summary", () => {
    renderHook(() => useGuildTutorial("members"))
    const steps = lastSteps()

    // A plain member: no Sync / Delete actions, members listed.
    onPage("guild-summary", "guild-members-table", "guild-members-cards")
    expect(shown(steps.desktop)).toEqual([
      '[data-testid="guild-summary"]',
      '[data-testid="guild-members-table"]',
    ])
    expect(shown(steps.mobile)).toEqual([
      '[data-testid="guild-summary"]',
      '[data-testid="guild-members-cards"]',
    ])

    // An empty guild seen by a member: only the summary is left.
    onPage("guild-summary")
    expect(shown(steps.desktop)).toEqual(['[data-testid="guild-summary"]'])
    expect(shown(steps.mobile)).toEqual(['[data-testid="guild-summary"]'])
  })
})
