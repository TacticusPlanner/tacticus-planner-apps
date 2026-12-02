import { describe, expect, it, vi } from "vitest"
import userEvent from "@testing-library/user-event"
import { fireEvent, render, screen, within } from "@/test/render"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (
      key: string,
      options?: {
        defaultValue?: string
        place?: number
        n?: number
        name?: string
        minimum?: number
      }
    ) =>
      key.startsWith("characters:") || key.startsWith("mows:")
        ? (options?.defaultValue ?? key)
        : options?.minimum !== undefined
          ? `${key}:${options.minimum}`
          : options?.place !== undefined
            ? `${key}:${options.place}`
            : options?.name !== undefined
              ? `${key}:${options.n ?? ""}:${options.name}`
              : key,
  }),
}))

import { OutcomeMark, PlacementBadge } from "./markers"
import { TeamMinimumPlayersContext } from "../model/team-minimum-players"
import { TeamStrip } from "./team-strip"

const units = [
  { unitId: "ultraCalgar", kind: "hero", position: 1, power: 1 },
  { unitId: "ultraTitus", kind: "hero", position: 0, power: 1 },
  { unitId: "ultraLandRaider", kind: "machineOfWar", position: 0, power: 1 },
] as const

describe("TeamStrip", () => {
  it("is a button per portrait: the heroes in slot order, then the Machine of War", () => {
    render(<TeamStrip units={[...units]} />)

    const team = screen.getByRole("group", {
      name: "guildPerformance:team.label",
    })
    expect(
      within(team)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual([
      "guildPerformance:team.hero:1:ultraTitus",
      "guildPerformance:team.hero:2:ultraCalgar",
      "guildPerformance:team.machineOfWar::ultraLandRaider",
    ])
  })

  it("overlaps 32px portraits in the compact layout", () => {
    render(<TeamStrip layout="compact" units={[...units]} />)

    const buttons = screen.getAllByRole("button")
    expect(buttons[0]).not.toHaveClass("-ml-3")
    expect(buttons[1]).toHaveClass("-ml-3")
    for (const button of buttons) {
      expect(button.firstElementChild).toHaveClass("size-portrait-xs")
    }
  })

  it("lifts a hovered portrait forward and names it, leaving the others in place", async () => {
    const user = userEvent.setup()
    render(<TeamStrip layout="stack" units={[...units]} />)
    const [lead, second] = screen.getAllByRole("button")

    expect(Number(lead?.style.zIndex)).toBeGreaterThan(
      Number(second?.style.zIndex)
    )
    await user.hover(second!)

    expect(second?.style.zIndex).toBe("10")
    expect(second).toHaveClass("-translate-y-1")
    expect(lead).not.toHaveClass("-translate-y-1")
    expect(await screen.findByRole("tooltip")).toHaveTextContent("ultraCalgar")
  })

  it("lifts a portrait on keyboard focus", async () => {
    const user = userEvent.setup()
    render(<TeamStrip units={[...units]} />)

    await user.tab()

    expect(screen.getAllByRole("button")[0]).toHaveClass("-translate-y-1")
  })

  it("keeps a touched portrait lifted until a tap elsewhere", () => {
    render(
      <>
        <TeamStrip layout="stack" units={[...units]} />
        <p>elsewhere</p>
      </>
    )
    const second = screen.getAllByRole("button")[1]!
    const original = document.elementFromPoint
    document.elementFromPoint = () => second

    fireEvent.pointerDown(second, { pointerType: "touch" })
    fireEvent.pointerUp(second, { pointerType: "touch" })
    expect(second).toHaveClass("-translate-y-1")

    fireEvent.pointerDown(screen.getByText("elsewhere"), {
      pointerType: "touch",
    })
    expect(second).not.toHaveClass("-translate-y-1")
    document.elementFromPoint = original
  })

  it("shows a locked team when the API hid it, naming the guild's team minimum", () => {
    const { unmount } = render(<TeamStrip units={null} />)

    expect(
      screen.getByRole("button", { name: "team.hiddenReason:3" })
    ).toHaveTextContent("team.hidden")
    unmount()

    render(
      <TeamMinimumPlayersContext value={5}>
        <TeamStrip units={null} />
      </TeamMinimumPlayersContext>
    )
    expect(
      screen.getByRole("button", { name: "team.hiddenReason:5" })
    ).toBeInTheDocument()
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
