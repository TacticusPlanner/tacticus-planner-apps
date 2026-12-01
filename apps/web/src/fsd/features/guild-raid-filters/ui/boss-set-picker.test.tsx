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
    name: (id: string) => id,
    hasName: () => true,
    portrait: () => undefined,
  }),
  RaidBossPortrait: () => <span />,
}))

import type { GuildRaidDifficulty } from "@/entities/guild-raid/performance"

import { BossSetPicker } from "./boss-set-picker"

const pair = (
  bossId: string,
  difficulty: GuildRaidDifficulty,
  set: number
) => ({ bossId, difficulty, set })

// Legendary sets 1-5 and Mythic sets 1-3 (0-based), plus one Epic set.
const available = [
  pair("tervigon", "Epic", 0),
  pair("tervigon", "Legendary", 0),
  pair("screamer", "Legendary", 1),
  pair("rogal", "Legendary", 2),
  pair("riptide", "Legendary", 3),
  pair("cawl", "Legendary", 4),
  pair("lion", "Mythic", 0),
  pair("szarekh", "Mythic", 1),
  pair("mortarion", "Mythic", 2),
]

const chips = () =>
  screen.getAllByRole("checkbox").map((chip) => chip.textContent)

describe("BossSetPicker", () => {
  it("lists the highest rarity first, each set led by its position code", () => {
    render(
      <BossSetPicker available={available} onChange={vi.fn()} picked={[]} />
    )

    expect(chips()).toEqual([
      'filters.code.Mythic:{"set":1}lion',
      'filters.code.Mythic:{"set":2}szarekh',
      'filters.code.Mythic:{"set":3}mortarion',
      'filters.code.Legendary:{"set":1}tervigon',
      'filters.code.Legendary:{"set":2}screamer',
      'filters.code.Legendary:{"set":3}rogal',
      'filters.code.Legendary:{"set":4}riptide',
      'filters.code.Legendary:{"set":5}cawl',
      'filters.code.Epic:{"set":1}tervigon',
    ])
  })

  it("toggles a set, and a rarity's label toggles its whole row", async () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <BossSetPicker available={available} onChange={onChange} picked={[]} />
    )

    await userEvent.click(
      screen.getByRole("checkbox", {
        name: /code\.Legendary\W+set\W+4\W+boss\W+riptide/,
      })
    )
    expect(onChange).toHaveBeenLastCalledWith([
      { bossId: "riptide", difficulty: "Legendary" },
    ])

    await userEvent.click(
      screen.getByRole("button", { name: /toggleRarity.*Mythic/ })
    )
    expect(onChange.mock.lastCall?.[0]).toHaveLength(3)

    const mythic = available
      .filter((item) => item.difficulty === "Mythic")
      .map(({ bossId, difficulty }) => ({ bossId, difficulty }))
    rerender(
      <BossSetPicker
        available={available}
        onChange={onChange}
        picked={mythic}
      />
    )
    await userEvent.click(
      screen.getByRole("button", { name: /toggleRarity.*Mythic/ })
    )
    expect(onChange).toHaveBeenLastCalledWith([])
  })

  it("picks the loop, every Legendary and Mythic set, or nothing", async () => {
    const onChange = vi.fn()
    render(
      <BossSetPicker available={available} onChange={onChange} picked={[]} />
    )

    await userEvent.click(
      screen.getByRole("button", { name: /filters\.presets\.loop/ })
    )
    expect(onChange).toHaveBeenLastCalledWith([
      { bossId: "cawl", difficulty: "Legendary" },
      { bossId: "riptide", difficulty: "Legendary" },
      { bossId: "lion", difficulty: "Mythic" },
      { bossId: "mortarion", difficulty: "Mythic" },
      { bossId: "szarekh", difficulty: "Mythic" },
    ])

    await userEvent.click(
      screen.getByRole("button", { name: /filters\.presets\.legendaryMythic/ })
    )
    expect(onChange.mock.lastCall?.[0]).toHaveLength(8)

    await userEvent.click(
      screen.getByRole("button", { name: /filters\.presets\.clear/ })
    )
    expect(onChange).toHaveBeenLastCalledWith([])
  })
})
