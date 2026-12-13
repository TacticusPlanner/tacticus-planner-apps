import { renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { useHomePageTutorial } from "./home-page.tutorial"

const register = vi.fn()

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => `localized:${key}` }),
}))
vi.mock("@/shared/tour", () => ({
  useTourPageSteps: (steps: unknown) => register(steps),
}))

describe("useHomePageTutorial", () => {
  it("registers localized desktop steps for the dashboard widgets and phone steps for the phone layout", () => {
    renderHook(() => useHomePageTutorial())
    const steps = register.mock.lastCall?.[0] as {
      desktop: { target: string; title: string; content: string }[]
      mobile: { target: string; title: string; content: string }[]
    }

    for (const step of [...steps.desktop, ...steps.mobile]) {
      expect(step.target).toMatch(/^\[data-testid="[a-z-]+"\]$/)
      expect(step.title).toContain("localized:tour.home.steps")
      expect(step.content).toContain("localized:tour.home.steps")
    }
    expect(steps.desktop.map((step) => step.target)).toEqual([
      '[data-testid="home-right-now"]',
      '[data-testid="home-raids-widget"]',
      '[data-testid="home-legendary-event"]',
      '[data-testid="home-events-widget"]',
      '[data-testid="home-projects-widget"]',
      '[data-testid="events-calendar-navigation"]',
      '[data-testid="events-calendar"]',
    ])
    expect(steps.mobile.map((step) => step.target)).toEqual([
      '[data-testid="home-search"]',
      '[data-testid="home-quick-links"]',
      '[data-testid="token-availability"]',
      '[data-testid="home-events"]',
      '[data-testid="home-legendary-event"]',
      '[data-testid="events-calendar-navigation"]',
      '[data-testid="events-calendar"]',
    ])
  })
})
