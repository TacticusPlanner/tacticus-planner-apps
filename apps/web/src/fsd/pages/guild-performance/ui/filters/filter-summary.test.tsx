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
