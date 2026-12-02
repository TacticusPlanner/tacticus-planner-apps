import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { render, screen, within } from "@/test/render"
import { offPlanBattle, ready } from "@/test/fixtures/daily-raids"
import { setViewportWidth } from "@/test/viewport"

import { MaterialDetailsProvider } from "./material-details-provider"
import { ResourceIconWithTooltip } from "./resource-icon"

const visual = {
  kind: "upgrade" as const,
  id: "U1" as never,
  rarity: "Common" as never,
  crafted: false,
}

/** Opens Ceramite's details from a plan run and returns its "In your plan" line. */
const openDetails = async (raids: ReturnType<typeof ready>) => {
  const user = userEvent.setup()
  render(
    <MaterialDetailsProvider raids={raids}>
      <ResourceIconWithTooltip
        label="Ceramite"
        resourceId="U1"
        visual={visual}
      />
    </MaterialDetailsProvider>
  )
  await user.click(screen.getByRole("button", { name: "Ceramite" }))
  await screen.findByRole("dialog", { name: "Ceramite" })
  return screen.getByTestId("material-details-U1-plan")
}

describe("ResourceIconWithTooltip", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("only names its material outside a plan run", async () => {
    const user = userEvent.setup()
    render(<ResourceIconWithTooltip label="Ceramite" visual={visual} />)

    const icon = screen.getByRole("button", { name: "Ceramite" })
    expect(icon).not.toHaveAttribute("aria-haspopup")
    await user.click(icon)
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("opens the material's details with today's raids and its have / need", async () => {
    const user = userEvent.setup()
    render(
      <MaterialDetailsProvider raids={ready()}>
        <ResourceIconWithTooltip
          label="Ceramite"
          resourceId="U1"
          visual={visual}
        />
      </MaterialDetailsProvider>
    )

    await user.hover(screen.getByRole("button", { name: "Ceramite" }))
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Ceramite")
    await user.click(screen.getByRole("button", { name: "Ceramite" }))

    const details = await screen.findByRole("dialog", { name: "Ceramite" })
    expect(details).toHaveTextContent("265 of 500 owned")
    expect(details).toHaveTextContent("Needed by Bellator, Aleph-Null")
    expect(
      within(details).getByRole("list", { name: "Raids" })
    ).toHaveTextContent("Indomitus")
  })

  it("opens the same details in a bottom sheet on a phone", async () => {
    setViewportWidth(390)
    const user = userEvent.setup()
    render(
      <MaterialDetailsProvider raids={ready()}>
        <ResourceIconWithTooltip
          label="Ceramite"
          resourceId="U1"
          visual={visual}
        />
      </MaterialDetailsProvider>
    )

    await user.click(screen.getByRole("button", { name: "Ceramite" }))
    const sheet = await screen.findByRole("dialog", { name: "Ceramite" })
    expect(sheet).toHaveTextContent("265 of 500 owned")
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
  })

  it("says when the plan is done farming the material", async () => {
    const line = await openDetails(
      ready({
        materialPlan: new Map([
          [
            "U1",
            {
              status: "Planned",
              firstDay: 2,
              lastDay: 9,
              doneDate: "2026-01-09",
              raids: 1240,
              energy: 7440.2,
            },
          ],
        ]),
      })
    )
    expect(line).toHaveTextContent(
      /^In your plan: done by Jan 9(, 2026)? · 1,240 raids · 7,440 energy$/
    )
  })

  it("says why the plan can't farm the material", async () => {
    const line = await openDetails(
      ready({
        materialPlan: new Map([
          ["U1", { status: "Blocked", reason: "NoFarmLocation" }],
        ]),
      })
    )
    expect(line).toHaveTextContent("In your plan: can't be farmed")
    expect(line).toHaveTextContent(
      "No accessible farming location provides a required resource."
    )
  })

  it("says when the plan doesn't raid the material", async () => {
    const line = await openDetails(ready())
    expect(line).toHaveTextContent("Not in your plan")
  })

  it("still lists a material's nodes once they are used up today, muted", async () => {
    const user = userEvent.setup()
    render(
      <MaterialDetailsProvider
        raids={ready({
          sourcesByResource: new Map([
            ["U3", { battleIds: [offPlanBattle], shops: [] }],
          ]),
          eligibleBattleIds: new Set([offPlanBattle]),
          attemptsLeftByBattle: new Map([[offPlanBattle, 0]]),
        })}
      >
        <ResourceIconWithTooltip
          label="Plasteel"
          resourceId="U3"
          visual={visual}
        />
      </MaterialDetailsProvider>
    )

    await user.click(screen.getByRole("button", { name: "Plasteel" }))
    const details = await screen.findByRole("dialog", { name: "Plasteel" })
    const campaigns = within(details).getByRole("list", { name: "Campaigns" })
    const node = within(campaigns).getByRole("listitem")
    expect(node).toHaveTextContent("Death Guard")
    expect(node).toHaveTextContent("Used up today")
    expect(node).toHaveAttribute("data-exhausted", "true")
  })
})
