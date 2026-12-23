import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { render, screen } from "@/test/render"

import { earnablePoints } from "../../model/hre-payoff-view"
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

function renderCard(onPlan: (() => void) | null) {
  render(
    <EarnableCard
      earnable={earnablePoints({
        startUtc: "2026-12-27T00:00:00Z",
        endUtc: "2027-01-10T00:00:00Z",
        nowMs: Date.parse("2026-12-23T10:00:00Z"),
        status: "upcoming",
        points: null,
        energyPerDay: 538,
        savedEnergy: 1000,
      })}
      onPlan={onPlan}
      onRefillsChange={vi.fn()}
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

  it("offers no plan once it is the plan", () => {
    renderCard(null)
    expect(screen.queryByTestId("hre-earnable-plan")).toBeNull()
  })
})
