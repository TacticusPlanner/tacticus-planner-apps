import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { render, screen } from "@/test/render"

import { earnablePoints } from "../../model/hre-payoff-view"
import type { EarnablePoints } from "../../model/hre-payoff-view"
import { EarnableCard } from "./earnable-card"

vi.mock("react-i18next", () => {
  const translation = {
    i18n: { language: "en", languages: ["en"], getResource: () => undefined },
    t: (key: string, values?: Record<string, unknown>) =>
      `${key} ${Object.values(values ?? {}).join(" ")}`,
  }
  return {
    initReactI18next: { type: "3rdParty", init: vi.fn() },
    useTranslation: () => translation,
  }
})

const refill = { key: "50", energy: 250, gems: [25, 50] }

function renderCard(
  onPlan: (() => void) | null,
  planned = false,
  overrides: Partial<EarnablePoints> = {}
) {
  render(
    <EarnableCard
      earnable={{
        ...earnablePoints({
          startUtc: "2026-12-27T00:00:00Z",
          endUtc: "2027-01-10T00:00:00Z",
          nowMs: Date.parse("2026-12-23T10:00:00Z"),
          status: "upcoming",
          points: null,
          pointsAt: null,
          energyPerDay: 538,
          savedEnergy: 1000,
        }),
        ...overrides,
      }}
      onPlan={onPlan}
      onRefillsChange={vi.fn()}
      planned={planned}
      reached={null}
      refill={refill}
      refills={[refill]}
    />
  )
}

describe("EarnableCard", () => {
  it("breaks a day down by source and adds up the event", async () => {
    const onPlan = vi.fn()
    renderCard(onPlan)
    expect(screen.getByTestId("hre-earnable-energy")).toHaveTextContent("2,152")
    expect(screen.getByTestId("hre-earnable-arena")).toHaveTextContent("270")
    expect(screen.getByTestId("hre-earnable-guildRaid")).toHaveTextContent("80")
    expect(screen.getByTestId("hre-earnable-day")).toHaveTextContent("2,502")
    expect(screen.getByTestId("hre-earnable-saved")).toHaveTextContent("4,000")
    // 14 × 2,502 + 4,000
    expect(screen.getByTestId("hre-earnable-total")).toHaveTextContent("39,000")
    await userEvent.click(screen.getByTestId("hre-earnable-plan"))
    expect(onPlan).toHaveBeenCalledOnce()
  })

  it("keeps the button in place, but off, once it is the plan", async () => {
    const onPlan = vi.fn()
    renderCard(onPlan, true)
    const button = screen.getByTestId("hre-earnable-plan")
    expect(button).toHaveTextContent("payoff.earnable.planned")
    expect(button).toHaveAttribute("aria-disabled", "true")
    await userEvent.click(button)
    expect(onPlan).not.toHaveBeenCalled()
  })

  it("offers no plan once the event runs", () => {
    renderCard(null)
    expect(screen.queryByTestId("hre-earnable-plan")).toBeNull()
  })

  it("asks for the points instead of an end total when they are unknown", () => {
    renderCard(null, false, { end: null, left: 5000 })
    const total = screen.getByTestId("hre-earnable-total")
    expect(total).toHaveTextContent("payoff.earnable.toCome 5,000")
    expect(total).toHaveTextContent("payoff.earnable.enterPoints")
    expect(total).not.toHaveTextContent("payoff.earnable.reaches")
  })
})
