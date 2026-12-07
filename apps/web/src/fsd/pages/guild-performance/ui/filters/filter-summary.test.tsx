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

import { DEFAULT_FILTER } from "../../model/performance-filters"
import { FilterSummary } from "./filter-summary"

/** Mirrors the mocked t, to spell out a name the component builds from several keys. */
const mockT = (key: string, options: Record<string, unknown>) =>
  `${key}:${JSON.stringify(options)}`
const pickName = (boss: string, difficulty: string) =>
  mockT("guildPerformance:summary.pick", {
    boss,
    rarity: mockT(`progression:rarities.${difficulty}`, {
      defaultValue: difficulty,
    }),
  })

describe("FilterSummary", () => {
  it("names the automatic pick the loop", () => {
    render(
      <FilterSummary
        appliedBosses={[
          { bossId: "magnus", difficulty: "Legendary" },
          { bossId: "magnus", difficulty: "Mythic" },
        ]}
        base={DEFAULT_FILTER}
        filter={DEFAULT_FILTER}
        onChange={vi.fn()}
      />
    )

    const line = screen.getByTestId("gp-filter-summary")
    expect(line).toHaveTextContent(/^guildPerformance:summary\.default/)
    expect(line).toHaveTextContent("guildPerformance:summary.parts.loop")
    expect(line).toHaveTextContent(
      "guildPerformance:summary.parts.encounters.All"
    )
  })

  it("names a custom default by its rarities", () => {
    const base = {
      ...DEFAULT_FILTER,
      bosses: [
        { bossId: "magnus", difficulty: "Legendary" as const },
        { bossId: "magnus", difficulty: "Mythic" as const },
      ],
    }
    render(
      <FilterSummary
        appliedBosses={base.bosses}
        base={base}
        filter={base}
        onChange={vi.fn()}
      />
    )

    expect(screen.getByTestId("gp-filter-summary")).toHaveTextContent(
      /summary\.parts\.bosses.*rarities\.Legendary.* \+ .*rarities\.Mythic/
    )
  })

  it("describes the guild's default, not the API's", () => {
    const base = { ...DEFAULT_FILTER, encounters: "All" as const }
    render(
      <FilterSummary
        appliedBosses={[]}
        base={base}
        filter={base}
        onChange={vi.fn()}
      />
    )

    expect(screen.queryByRole("button")).not.toBeInTheDocument()
    expect(screen.getByTestId("gp-filter-summary")).toHaveTextContent(
      "guildPerformance:summary.parts.encounters.All"
    )
  })

  it("shows each group that differs from the default as a removable chip", async () => {
    const onChange = vi.fn()
    render(
      <FilterSummary
        appliedBosses={[]}
        base={DEFAULT_FILTER}
        filter={{ ...DEFAULT_FILTER, encounters: "Primes", kills: "Include" }}
        onChange={onChange}
      />
    )

    const chips = screen.getAllByRole("button")
    expect(chips).toHaveLength(2)
    await userEvent.click(chips[1]!)
    expect(onChange).toHaveBeenCalledWith({
      ...DEFAULT_FILTER,
      encounters: "Primes",
    })
  })

  it("names every pick of a counted chip on focus, and a tap still removes it", async () => {
    const onChange = vi.fn()
    const bosses = [
      { bossId: "magnus", difficulty: "Legendary" as const },
      { bossId: "magnus", difficulty: "Mythic" as const },
      { bossId: "mortarion", difficulty: "Mythic" as const },
    ]
    render(
      <FilterSummary
        appliedBosses={bosses}
        base={DEFAULT_FILTER}
        filter={{ ...DEFAULT_FILTER, bosses }}
        onChange={onChange}
      />
    )

    const chip = screen.getByRole("button", { name: /summary\.remove/ })
    expect(chip).toHaveTextContent('guildPerformance:summary.picks:{"count":3}')
    // The visible count, then every boss and rarity pair.
    const label = mockT("guildPerformance:summary.picks", { count: 3 })
    const picks = [
      pickName("Magnus", "Legendary"),
      pickName("Magnus", "Mythic"),
      pickName("Mortarion", "Mythic"),
    ].join(", ")
    expect(chip).toHaveAccessibleName(
      mockT("guildPerformance:summary.remove", {
        filter: `${label}: ${picks}`,
      })
    )
    await userEvent.tab()
    const hint = await screen.findAllByTestId("gp-filter-chip-bosses-hint")
    expect(hint[0]).toHaveTextContent("Magnus")
    expect(hint[0]).toHaveTextContent("Mortarion")
    await userEvent.click(chip)
    expect(onChange).toHaveBeenCalledWith(DEFAULT_FILTER)
  })

  it("removing a chip goes back to the guild's default", async () => {
    const onChange = vi.fn()
    const base = { ...DEFAULT_FILTER, encounters: "All" as const }
    render(
      <FilterSummary
        appliedBosses={[]}
        base={base}
        filter={{ ...base, encounters: "Boss" }}
        onChange={onChange}
      />
    )

    await userEvent.click(screen.getByRole("button"))
    expect(onChange).toHaveBeenCalledWith(base)
  })
})
