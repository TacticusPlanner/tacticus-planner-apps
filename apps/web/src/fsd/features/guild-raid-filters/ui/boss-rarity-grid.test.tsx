import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { render, screen } from "@/test/render"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
  }),
}))
vi.mock("@/entities/raid-boss", () => ({
  useRaidBossDisplay: () => ({
    name: (id: string) => (id === "magnus" ? "Magnus" : "Mortarion"),
    hasName: () => true,
    portrait: () => undefined,
  }),
}))

import { BossRarityGrid } from "./boss-rarity-grid"

const available = [
  { bossId: "magnus", difficulty: "Legendary", set: 2 },
  { bossId: "magnus", difficulty: "Mythic", set: 2 },
  { bossId: "mortarion", difficulty: "Legendary", set: 0 },
] as const

describe("BossRarityGrid", () => {
  it("toggles a cell, a whole boss row and a whole rarity column", async () => {
    const onChange = vi.fn()
    render(
      <BossRarityGrid
        available={[...available]}
        onChange={onChange}
        picked={[]}
      />
    )

    // Rows follow fight order: Mortarion (Legendary set 0) before Magnus (set 2).
    const rows = screen.getAllByRole("button", { name: /^(Magnus|Mortarion)$/ })
    expect(rows.map((row) => row.textContent)).toEqual(["Mortarion", "Magnus"])

    await userEvent.click(screen.getAllByRole("checkbox")[0]!)
    expect(onChange).toHaveBeenLastCalledWith([
      { bossId: "mortarion", difficulty: "Legendary" },
    ])

    await userEvent.click(screen.getByRole("button", { name: "Magnus" }))
    expect(onChange).toHaveBeenLastCalledWith([
      { bossId: "magnus", difficulty: "Legendary" },
      { bossId: "magnus", difficulty: "Mythic" },
    ])
  })

  it("marks a pair the season never fought as not pickable", () => {
    render(
      <BossRarityGrid
        available={[...available]}
        onChange={vi.fn()}
        picked={[]}
      />
    )

    // Mortarion was never fought at Mythic: two Legendary cells and one Mythic cell are checkboxes.
    expect(screen.getAllByRole("checkbox")).toHaveLength(3)
    expect(
      screen.getByRole("button", { name: /filters\.notFought/ })
    ).toBeInTheDocument()
  })
})
