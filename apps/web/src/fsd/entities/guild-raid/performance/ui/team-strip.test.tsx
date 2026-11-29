import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@/test/render"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string; place?: number }) =>
      key.startsWith("characters:") || key.startsWith("mows:")
        ? (options?.defaultValue ?? key)
        : options?.place !== undefined
          ? `${key}:${options.place}`
          : key,
  }),
}))

import { OutcomeMark, PlacementBadge } from "./markers"
import { TeamStrip } from "./team-strip"

const units = [
  { unitId: "ultraCalgar", kind: "hero", position: 1, power: 1 },
  { unitId: "ultraTitus", kind: "hero", position: 0, power: 1 },
  { unitId: "ultraLandRaider", kind: "machineOfWar", position: 0, power: 1 },
] as const

describe("TeamStrip", () => {
  it("names the heroes in slot order, then the Machine of War", () => {
    render(<TeamStrip units={[...units]} />)

    expect(
      screen.getByRole("img", {
        name: "ultraTitus, ultraCalgar, ultraLandRaider",
      })
    ).toBeInTheDocument()
  })

  it("shows a locked team when the API hid it", () => {
    render(<TeamStrip units={null} />)

    expect(
      screen.getByRole("button", { name: "team.hiddenReason" })
    ).toHaveTextContent("team.hidden")
  })

  it("says so when the hit carried no team", () => {
    render(<TeamStrip units={[]} />)

    expect(screen.getByText("guildPerformance:team.none")).toBeInTheDocument()
  })
})

describe("markers", () => {
  it("labels a placement and an outcome", () => {
    render(
      <>
        <PlacementBadge place={2} />
        <OutcomeMark outcome="Skipped" />
      </>
    )

    expect(screen.getByLabelText("placement.label:2")).toHaveTextContent("2")
    expect(
      screen.getByRole("img", { name: "outcome.Skipped" })
    ).toBeInTheDocument()
  })
})
