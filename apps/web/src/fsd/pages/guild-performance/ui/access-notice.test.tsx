import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, within } from "@/test/render"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { minimum?: number }) =>
      options?.minimum === undefined ? key : `${key}:${options.minimum}`,
  }),
}))

import type { RaidAccessFlags } from "@/entities/guild-raid/performance"

import { AccessNotice } from "./access-notice"

const flags = (level: RaidAccessFlags["level"]) =>
  ({ level }) as unknown as RaidAccessFlags

beforeEach(() => {
  // A coarse pointer opens the hint as a dialog on tap.
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(pointer: coarse)",
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** The hint's lines, each as its text (with the team minimum the mock appends) and whether it is ticked. */
async function openLines() {
  await userEvent.click(
    screen.getByRole("button", { name: "access.whatYouCanSee" })
  )
  const dialog = await screen.findByRole("dialog")
  return within(dialog)
    .getAllByText(/^access\.line\./)
    .map((line) => [
      line.textContent,
      line.querySelector("svg")?.classList.contains("text-band-above"),
    ])
}

describe("AccessNotice", () => {
  it("hides names and teams fewer than the guild's minimum used, by default", async () => {
    render(
      <AccessNotice
        flags={flags("ownAndTotals")}
        isLeader={false}
        privacy={{ teamMinimumPlayers: 3, showNames: false }}
      />
    )

    const lines = await openLines()
    expect(lines).toContainEqual(["access.line.othersNames:3", false])
    expect(lines).toContainEqual(["access.line.rareTeams:3", false])
  })

  it("ticks names and every team when the guild shows them", async () => {
    render(
      <AccessNotice
        flags={flags("ownAndTotals")}
        isLeader={false}
        privacy={{ teamMinimumPlayers: 1, showNames: true }}
      />
    )

    const lines = await openLines()
    expect(lines).toContainEqual(["access.line.othersNames:1", true])
    expect(lines).toContainEqual(["access.line.allTeams:1", true])
    expect(lines.map(([text]) => text)).not.toContain("access.line.rareTeams:1")
  })
})
