import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen } from "@/test/render"
import type { HrePrepTokens } from "@/entities/hre-mission"

import { GetReadyCard } from "./get-ready-card"

const { mocks } = vi.hoisted(() => ({
  mocks: { data: { energy: null, tokens: [], synced: true } as unknown },
}))
vi.mock("../../model/use-hre-get-ready", () => ({
  useHreGetReady: () => mocks.data,
}))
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

const START = "2026-12-27T00:00:00Z"
const NOW = Date.parse("2026-12-23T10:00:00Z")
const energy = {
  cap: 60,
  capKnown: true,
  regenerated: 288,
  refills: [
    { key: "none", energy: 0, gems: [] },
    { key: "ad", energy: 90, gems: [] },
    { key: "50", energy: 250, gems: [25, 50] },
  ],
}
const tokens = (overrides: Partial<HrePrepTokens>): HrePrepTokens => ({
  held: 6,
  max: 15,
  spendable: 0,
  atStart: 15,
  freeUntilMs: NOW - 1,
  ...overrides,
})

function renderCard(saved: { held?: number; refills?: string } = {}) {
  const onEnergyChange = vi.fn()
  render(
    <GetReadyCard
      heldEnergy={saved.held ?? null}
      heldEnergyAt={null}
      nowMs={NOW}
      onEnergyChange={onEnergyChange}
      onRefillsChange={vi.fn()}
      prep={{ startMs: NOW - 1, arena: true }}
      refills={saved.refills ?? null}
      startUtc={START}
    />
  )
  return { onEnergyChange }
}

describe("GetReadyCard", () => {
  beforeEach(() => {
    mocks.data = { energy, tokens: [], synced: true }
  })

  it("banks a full bar and the usual refills until the start", () => {
    renderCard()
    // 60 + 4 days × 250, at about 4 points per energy.
    expect(screen.getByTestId("hre-get-ready-bank")).toHaveTextContent(
      "1,060 4,240"
    )
    expect(screen.getByTestId("hre-get-ready-refills")).toHaveTextContent(
      "25 + 50"
    )
  })

  it("banks from the energy saved and the refills picked", async () => {
    // 400 holds today's refill, so 3 more days × 90 come on top.
    const { onEnergyChange } = renderCard({ held: 400, refills: "ad" })
    expect(screen.getByTestId("hre-get-ready-bank")).toHaveTextContent(
      "670 2,680"
    )
    await userEvent.type(screen.getByTestId("hre-get-ready-energy"), "5")
    expect(onEnergyChange).toHaveBeenLastCalledWith(4005)
  })

  it("asks for today's refills in the energy saved", () => {
    renderCard()
    expect(
      screen.getByTestId("hre-get-ready-energy")
    ).toHaveAccessibleDescription(/payoff\.ready\.heldHint/)
  })

  it("asks to buy refills only when some are picked", () => {
    renderCard({ refills: "none" })
    expect(screen.getByTestId("hre-get-ready-steps")).not.toHaveTextContent(
      "payoff.ready.steps.refill"
    )
  })

  it("names the energy cap only when it is the player's own", () => {
    mocks.data = { energy: { ...energy, cap: 147 }, tokens: [], synced: true }
    renderCard()
    expect(screen.getByTestId("hre-get-ready-steps")).toHaveTextContent(
      "payoff.ready.steps.refill 147"
    )
  })

  it("leaves the energy cap out when it isn't known", () => {
    mocks.data = {
      energy: { ...energy, capKnown: false },
      tokens: [],
      synced: true,
    }
    renderCard()
    expect(screen.getByTestId("hre-get-ready-steps")).toHaveTextContent(
      "payoff.ready.steps.refillNoCap"
    )
  })

  it("asks for a sync when no tokens are synced", () => {
    mocks.data = { energy, tokens: [], synced: false }
    renderCard()
    expect(screen.getByTestId("hre-get-ready-not-synced")).toBeInTheDocument()
  })

  it.each([
    ["free", { freeUntilMs: NOW + 3_600_000 }],
    ["spend", { spendable: 2 }],
    ["keep", {}],
    ["short", { atStart: 9 }],
  ])("tells what to do with the tokens: %s", (advice, overrides) => {
    mocks.data = {
      energy: null,
      tokens: [{ mode: "arena", tokens: tokens(overrides) }],
      synced: true,
    }
    renderCard()
    expect(screen.getByTestId("hre-get-ready-arena")).toHaveTextContent(
      `payoff.ready.tokens.${advice}`
    )
    expect(screen.queryByTestId("hre-get-ready-bank")).toBeNull()
  })
})
