import { fireEvent, render, screen } from "@/test/render"
import { describe, expect, it, vi } from "vitest"

import { LevelRequirementNote } from "./level-requirement-note"

const preview = {
  requiredLevel: 32,
  currentLevel: 31,
  remainingXp: 12_200,
  cost: { books: 1, gold: 500 },
}

const manual = { manualXp: false, onManualXpChange: vi.fn() }

describe("LevelRequirementNote", () => {
  it("names the default Legendary rarity when none is passed (today's behavior)", () => {
    render(<LevelRequirementNote {...manual} preview={preview} />)

    expect(screen.getByTestId("create-goal-level-cost")).toHaveTextContent(
      "≈ 1 Legendary XP Book"
    )
  })

  it("names the selected rarity, matching the book count the setting already changed (worked Epic example)", () => {
    render(
      <LevelRequirementNote
        {...manual}
        preview={{ ...preview, cost: { books: 5, gold: 2_500 } }}
        xpBookRarity="Epic"
      />
    )

    expect(screen.getByTestId("create-goal-level-cost")).toHaveTextContent(
      "≈ 5 Epic XP Books"
    )
  })

  it("drops the book cost once the player farms the XP themselves", () => {
    const onManualXpChange = vi.fn()
    const { rerender } = render(
      <LevelRequirementNote
        manualXp={false}
        onManualXpChange={onManualXpChange}
        preview={preview}
      />
    )
    fireEvent.click(screen.getByRole("switch", { name: "Manually farm XP" }))
    expect(onManualXpChange).toHaveBeenCalledWith(true)

    rerender(
      <LevelRequirementNote
        manualXp
        onManualXpChange={onManualXpChange}
        preview={preview}
      />
    )
    expect(
      screen.queryByTestId("create-goal-level-cost")
    ).not.toBeInTheDocument()
  })

  it("renders nothing without a preview", () => {
    render(<LevelRequirementNote {...manual} preview={undefined} />)
    expect(
      screen.queryByTestId("create-goal-level-requirement")
    ).not.toBeInTheDocument()
  })
})
