import { describe, expect, it, vi } from "vitest"

import { render, screen } from "@/test/render"

const raids = vi.hoisted(() => ({ current: {} as unknown }))
vi.mock("../model/use-daily-raids", () => ({
  useDailyRaids: () => raids.current,
}))
const details = vi.hoisted(() => vi.fn(() => <div>Farm sources</div>))
vi.mock("./material-details", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./material-details")>()),
  MaterialDetails: details,
}))

import { PlannedMaterialDetailsBody } from "./planned-material-details"

const body = <PlannedMaterialDetailsBody projectId={null} resourceId="mat" />

describe("PlannedMaterialDetailsBody", () => {
  it.each(["no-goals", "no-farmable"])(
    "still shows where a material comes from when the plan is %s",
    (status) => {
      const sourcesByResource = new Map([["mat", []]])
      raids.current = {
        status,
        sourcesByResource,
        eligibleBattleIds: new Set(),
        locationsByBattleId: new Map(),
        attemptsLeftByBattle: new Map(),
      }
      render(body)

      expect(screen.getByText("Farm sources")).toBeInTheDocument()
      expect(details).toHaveBeenLastCalledWith(
        expect.objectContaining({
          raids: expect.objectContaining({ sourcesByResource }),
        }),
        undefined
      )
    }
  )

  it("says the raids aren't available when they fail to load", () => {
    raids.current = { status: "error" }
    render(body)

    expect(
      screen.getByText("Today's raids aren't available for this material.")
    ).toBeInTheDocument()
  })
})
