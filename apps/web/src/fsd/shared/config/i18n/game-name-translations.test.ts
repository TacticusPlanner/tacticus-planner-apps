import { describe, expect, it } from "vitest"

import curated from "../../../../../datamine/curated-names.json"
import { compareCodeUnits } from "../../lib/compare"

// The namespaces `scripts/generate-game-names-i18n.mjs` writes from the pinned datamine.
const files = import.meta.glob<Record<string, string>>(
  "../../../../../public/locales/*/{upgrades,abilities,equipmentItems,characters,mows,traits,factions,mythicQuestTasks,offerTitles,terrain}.json",
  { eager: true, import: "default" }
)

/** namespace -> locale -> table. */
const tables: Record<string, Record<string, Record<string, string>>> = {}
for (const [path, table] of Object.entries(files)) {
  const match = /\/locales\/([^/]+)\/([^/]+)\.json$/.exec(path)
  if (!match?.[1] || !match[2]) throw new Error(`unexpected path ${path}`)
  ;(tables[match[2]] ??= {})[match[1]] = table
}

describe("game name translations", () => {
  it("covers the same ids in every locale with no empty terms", () => {
    expect(Object.keys(tables).toSorted(compareCodeUnits)).toEqual([
      "abilities",
      "characters",
      "equipmentItems",
      "factions",
      "mows",
      "mythicQuestTasks",
      "offerTitles",
      "terrain",
      "traits",
      "upgrades",
    ])
    for (const [namespace, locales] of Object.entries(tables)) {
      expect(
        Object.keys(locales).toSorted(compareCodeUnits),
        namespace
      ).toEqual(["de", "en", "es", "fr"])
      const enKeys = Object.keys(locales.en ?? {}).toSorted(compareCodeUnits)
      expect(enKeys.length, namespace).toBeGreaterThan(10)
      for (const [code, table] of Object.entries(locales)) {
        expect(
          Object.keys(table).toSorted(compareCodeUnits),
          `${namespace}/${code}`
        ).toEqual(enKeys)
        for (const [id, term] of Object.entries(table)) {
          expect(term.trim(), `${namespace}/${code}:${id}`).not.toBe("")
        }
      }
    }
  })

  it("applies the curated terms in each locale they give", () => {
    for (const [namespace, entry] of Object.entries(curated)) {
      if (typeof entry === "string" || !("values" in entry)) continue
      for (const [id, value] of Object.entries(entry.values)) {
        for (const [locale, term] of Object.entries(value)) {
          if (locale === "why") continue
          expect(
            tables[namespace]?.[locale]?.[id],
            `${namespace}/${locale}:${id}`
          ).toBe(term)
        }
      }
    }
  })

  it("generates the event mission texts in every locale", () => {
    const missions = import.meta.glob<
      Record<"tasks" | "chains" | "gameModes", Record<string, string>>
    >("../../../../../public/locales/*/eventMissions.json", {
      eager: true,
      import: "default",
    })
    type MissionTable = (typeof missions)[string]
    const byLocale: Record<string, MissionTable> = Object.fromEntries(
      Object.entries(missions).map(([path, table]) => [
        /\/locales\/([^/]+)\//.exec(path)?.[1] ?? path,
        table,
      ])
    )
    expect(Object.keys(byLocale).toSorted(compareCodeUnits)).toEqual([
      "de",
      "en",
      "es",
      "fr",
    ])
    for (const group of ["tasks", "chains", "gameModes"] as const) {
      const enKeys = Object.keys(byLocale.en?.[group] ?? {}).toSorted(
        compareCodeUnits
      )
      expect(enKeys.length, group).toBeGreaterThan(0)
      for (const [code, table] of Object.entries(byLocale)) {
        expect(
          Object.keys(table[group]).toSorted(compareCodeUnits),
          `${group}/${code}`
        ).toEqual(enKeys)
      }
    }
    expect(byLocale.en?.tasks.TraverseHexes).toBe(
      "Traverse {[TARGET_AMOUNT]} hexes with your characters"
    )
    expect(byLocale.de?.chains.October2026FreeMissionChain).toBe(
      "GRABENKÄMPFER – {[CHAIN_POSITION]}/{[CHAIN_LENGTH]}"
    )
    expect(byLocale.fr?.gameModes.Survival).toBe("Survie")
  })

  it("titles paid offers as the game's shop does, slots filled and markup dropped", () => {
    const titles = tables.offerTitles
    expect(titles?.en?.product_elder_leg_chaos_loot_shd).toBe(
      "Legendary Chaos Loot"
    )
    expect(titles?.de?.product_elder_leg_chaos_loot_shd).toBe(
      "Legendäre Chaos-Beute"
    )
    // `{[EVENT_HERO]}` filled from the view's `unitId` parameter.
    expect(titles?.en?.realMoneyProduct_lhe_adventure_bundle_91).toBe(
      "Zapspitta Quest Bundle"
    )
    // Only the home screen carousel titles a battle pass ("Ultimate Pass" for the premium one).
    expect(titles?.en?.product_bp_44).toBeUndefined()
    for (const title of Object.values(titles?.en ?? {})) {
      expect(title).not.toMatch(/[<>{}[\]]/)
    }
  })

  it("carries the game's own localized terms", () => {
    expect(tables.characters?.en?.votanUthar).toBe("Ûthar")
    expect(tables.traits?.de?.Flying).toBe("Fliegend")
  })
})
