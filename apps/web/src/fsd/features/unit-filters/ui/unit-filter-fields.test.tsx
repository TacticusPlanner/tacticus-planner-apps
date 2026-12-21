import { beforeAll, describe, expect, it, vi } from "vitest"
import type { i18n as I18n } from "i18next"
import { I18nextProvider } from "react-i18next"

import { createTestI18n } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"

import { defaultUnitFilters } from "../model/unit-filters"
import type { UnitFilterOptions } from "../model/use-unit-filter-options"
import { UnitFilterFields } from "./unit-filter-fields"

let i18n: I18n
beforeAll(async () => {
  i18n = await createTestI18n("en")
})

const options: UnitFilterOptions = {
  factions: [
    { id: "Ultramarines", name: "Ultramarines", alliance: "Imperial" },
    { id: "BlackLegion", name: "Black Legion", alliance: "Chaos" },
  ],
  hits: [1, 2, 3],
  movements: [2, 3],
  ranges: [2, 3],
  damageTypes: [{ id: "Bolter", name: "Bolter" }],
  traits: [
    { id: "Flying", name: "Flying" },
    { id: "Psyker", name: "Psyker" },
  ],
  shardSources: ["Elite", "none"],
}

function renderFields(rosterAvailable = true) {
  const update = vi.fn()
  render(
    <I18nextProvider i18n={i18n}>
      <UnitFilterFields
        filters={defaultUnitFilters}
        update={update}
        options={options}
        rosterAvailable={rosterAvailable}
        layout="panel"
      />
    </I18nextProvider>
  )
  return update
}

/** Opens a Radix select from the keyboard (jsdom has no pointer capture) and picks `name`. */
function choose(trigger: HTMLElement, name: string) {
  trigger.focus()
  fireEvent.keyDown(trigger, { key: "Enter" })
  fireEvent.click(screen.getByRole("option", { name }))
}

describe("UnitFilterFields", () => {
  it("changes the query from each select", () => {
    const update = renderFields()

    choose(screen.getByLabelText("Alliance"), "Chaos")
    expect(update).toHaveBeenLastCalledWith({ alliance: "Chaos" })

    choose(screen.getByLabelText("Unit type"), "Machines of War")
    expect(update).toHaveBeenLastCalledWith({ kind: "mow" })
  })

  it("changes the query from the faction, rarity and rank pickers", () => {
    const update = renderFields()

    fireEvent.click(screen.getByRole("combobox", { name: "Faction" }))
    fireEvent.click(screen.getByRole("option", { name: /Black Legion/ }))
    expect(update).toHaveBeenLastCalledWith({ factions: ["BlackLegion"] })

    fireEvent.click(screen.getByRole("combobox", { name: "Rarity" }))
    fireEvent.click(screen.getByRole("option", { name: /Mythic/ }))
    expect(update).toHaveBeenLastCalledWith({ rarities: ["Mythic"] })

    fireEvent.click(screen.getByRole("combobox", { name: "Lowest rank" }))
    fireEvent.click(screen.getByRole("option", { name: /Gold I$/ }))
    expect(update).toHaveBeenLastCalledWith({ rankMin: "Gold1" })

    fireEvent.click(screen.getByRole("combobox", { name: "Highest rank" }))
    fireEvent.click(screen.getByRole("option", { name: /Diamond III/ }))
    expect(update).toHaveBeenLastCalledWith({ rankMax: "Diamond3" })
  })

  it("changes the query from each combat control", () => {
    const update = renderFields()

    choose(screen.getByLabelText("Attack type"), "Ranged")
    expect(update).toHaveBeenLastCalledWith({ attack: "ranged" })

    choose(screen.getByLabelText("Summons"), "Forced summons")
    expect(update).toHaveBeenLastCalledWith({ summons: "forced" })

    choose(screen.getByLabelText("Ability role"), "Damage")
    expect(update).toHaveBeenLastCalledWith({ abilityRole: "damage" })

    choose(screen.getByLabelText("Ability target"), "Area (AoE)")
    expect(update).toHaveBeenLastCalledWith({ abilityTarget: "aoe" })

    choose(screen.getByLabelText("Ability attack"), "Melee")
    expect(update).toHaveBeenLastCalledWith({ abilityAttack: "melee" })

    choose(screen.getByLabelText("Fewest hits"), "2")
    expect(update).toHaveBeenLastCalledWith({ hitsMin: 2 })

    choose(screen.getByLabelText("Most hits"), "3")
    expect(update).toHaveBeenLastCalledWith({ hitsMax: 3 })

    choose(screen.getByLabelText("Movement"), "3")
    expect(update).toHaveBeenLastCalledWith({ movement: 3 })

    choose(screen.getByLabelText("Shortest range"), "2")
    expect(update).toHaveBeenLastCalledWith({ rangeMin: 2 })

    choose(screen.getByLabelText("Longest range"), "3")
    expect(update).toHaveBeenLastCalledWith({ rangeMax: 3 })

    fireEvent.click(screen.getByRole("combobox", { name: "Damage types" }))
    fireEvent.click(screen.getByRole("option", { name: /Bolter/ }))
    expect(update).toHaveBeenLastCalledWith({ damageTypes: ["Bolter"] })

    fireEvent.click(screen.getByRole("combobox", { name: "Traits" }))
    fireEvent.click(screen.getByRole("option", { name: /Psyker/ }))
    expect(update).toHaveBeenLastCalledWith({ traits: ["Psyker"] })

    fireEvent.click(screen.getByRole("combobox", { name: "Shard source" }))
    fireEvent.click(screen.getByRole("option", { name: /Not in a campaign/ }))
    expect(update).toHaveBeenLastCalledWith({ shardSources: ["none"] })

    fireEvent.click(screen.getByRole("combobox", { name: "Lowest stars" }))
    fireEvent.click(screen.getByRole("option", { name: /Legendary 3★/ }))
    expect(update).toHaveBeenLastCalledWith({
      starsMin: "Legendary:RedThreeStars",
    })
  })

  it("keeps both ends of each range in one named group", () => {
    renderFields()
    for (const [range, ends] of [
      ["Rank range", ["Lowest rank", "Highest rank"]],
      ["Stars range", ["Lowest stars", "Highest stars"]],
      [
        "Active / primary ability level",
        [
          "Active / primary ability level (lowest)",
          "Active / primary ability level (highest)",
        ],
      ],
      [
        "Passive / secondary ability level",
        [
          "Passive / secondary ability level (lowest)",
          "Passive / secondary ability level (highest)",
        ],
      ],
      ["Hits", ["Fewest hits", "Most hits"]],
      ["Attack range", ["Shortest range", "Longest range"]],
    ] as const) {
      const group = screen.getByRole("group", { name: range })
      for (const end of ends) {
        expect(
          within(group).getByRole("combobox", { name: end })
        ).toBeInTheDocument()
      }
    }
  })

  it("changes the query from the ability level pickers", () => {
    const update = renderFields()

    fireEvent.click(
      screen.getByRole("combobox", {
        name: "Active / primary ability level (lowest)",
      })
    )
    fireEvent.click(screen.getByRole("option", { name: "1" }))
    expect(update).toHaveBeenLastCalledWith({ ability1Min: 1 })

    fireEvent.click(
      screen.getByRole("combobox", {
        name: "Passive / secondary ability level (highest)",
      })
    )
    fireEvent.click(screen.getByRole("option", { name: "60" }))
    expect(update).toHaveBeenLastCalledWith({ ability2Max: 60 })
  })

  it("names the ability level ranges after the picked unit type", () => {
    for (const [kind, first, second] of [
      ["character", "Active ability level", "Passive ability level"],
      ["mow", "Primary ability level", "Secondary ability level"],
    ] as const) {
      const { unmount } = render(
        <I18nextProvider i18n={i18n}>
          <UnitFilterFields
            filters={{ ...defaultUnitFilters, kind }}
            update={vi.fn()}
            options={options}
            rosterAvailable
            layout="panel"
          />
        </I18nextProvider>
      )
      expect(screen.getByRole("group", { name: first })).toBeInTheDocument()
      expect(screen.getByRole("group", { name: second })).toBeInTheDocument()
      unmount()
    }
  })

  it("clears each multi-select in one step once something is picked", () => {
    const update = vi.fn()
    render(
      <I18nextProvider i18n={i18n}>
        <UnitFilterFields
          filters={{
            ...defaultUnitFilters,
            factions: ["BlackLegion"],
            rarities: ["Epic"],
            damageTypes: ["Bolter"],
            traits: ["Psyker", "Flying"],
            shardSources: ["none"],
          }}
          update={update}
          options={options}
          rosterAvailable
          layout="panel"
        />
      </I18nextProvider>
    )

    for (const [button, patch] of [
      ["Clear factions", { factions: [] }],
      ["Clear rarities", { rarities: [] }],
      ["Clear damage types", { damageTypes: [] }],
      ["Clear traits", { traits: [] }],
      ["Clear shard sources", { shardSources: [] }],
    ] as const) {
      fireEvent.click(screen.getByRole("button", { name: button }))
      expect(update).toHaveBeenLastCalledWith(patch)
    }
  })

  it("offers no clear button while nothing is picked", () => {
    renderFields()
    expect(screen.queryByRole("button", { name: /^Clear/ })).toBeNull()
  })

  it("groups the controls into five sections", () => {
    renderFields()
    for (const [section, fields] of [
      ["Unit", ["Alliance", "Unit type"]],
      ["Progression", ["Rank range", "Stars range"]],
      ["Attack", ["Attack type", "Hits", "Attack range"]],
      ["Abilities", ["Ability role", "Ability target", "Summons"]],
      ["Traits and more", ["Movement"]],
    ] as const) {
      const region = screen.getByRole("region", { name: section })
      for (const field of fields) {
        expect(within(region).getByLabelText(field)).toBeInTheDocument()
      }
    }
  })

  it("shows each section's active filter count beside its title", () => {
    render(
      <I18nextProvider i18n={i18n}>
        <UnitFilterFields
          filters={{
            ...defaultUnitFilters,
            attack: "ranged",
            hitsMin: 2,
            hitsMax: 3,
          }}
          update={vi.fn()}
          options={options}
          rosterAvailable
          layout="panel"
        />
      </I18nextProvider>
    )
    expect(
      screen.getByRole("heading", { name: "Attack · 2" })
    ).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Unit" })).toBeInTheDocument()
  })

  it("disables the rank, stars and ability level ranges without a roster and explains why", () => {
    renderFields(false)

    const note = "Rank, stars and ability level filters need a synced roster."
    expect(screen.getByText(note)).toBeInTheDocument()
    // Hide unowned lives in the toolbar; the panel has no Ownership filter.
    expect(screen.queryByLabelText("Ownership")).not.toBeInTheDocument()
    const rankRange = screen.getByRole("group", { name: "Rank range" })
    expect(rankRange).toHaveAccessibleDescription(note)
    for (const picker of within(rankRange).getAllByRole("combobox")) {
      expect(picker).toBeDisabled()
    }
    for (const name of [
      "Stars range",
      "Active / primary ability level",
      "Passive / secondary ability level",
    ]) {
      const range = screen.getByRole("group", { name })
      expect(range).toHaveAccessibleDescription(note)
      for (const picker of within(range).getAllByRole("combobox")) {
        expect(picker).toBeDisabled()
      }
    }
    expect(screen.getByLabelText("Alliance")).toBeEnabled()
    expect(screen.getByRole("combobox", { name: "Rarity" })).toBeEnabled()
    // The combat filters read only the catalog, so they stay available.
    expect(screen.getByLabelText("Attack type")).toBeEnabled()
    expect(screen.getByRole("combobox", { name: "Traits" })).toBeEnabled()
  })
})
