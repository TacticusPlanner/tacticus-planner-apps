import { describe, expect, it } from "vitest"

import de from "../../../../../public/locales/de/gameKeywords.json"
import en from "../../../../../public/locales/en/gameKeywords.json"
import gaps from "../../../../../public/locales/en/gameKeywordGaps.json"
import es from "../../../../../public/locales/es/gameKeywords.json"
import fr from "../../../../../public/locales/fr/gameKeywords.json"
import { compareCodeUnits } from "../../lib/compare"

type Entry = {
  name?: string
  description: string
  variables: Record<string, (string | number)[]>
}
const locales = { de, en, es, fr } as Record<string, Record<string, Entry>>

const rulesText = import.meta.glob<string>(
  [
    "../../../../../public/locales/*/npcAbilityText/*.json",
    "../../../../../public/locales/*/raidBossAbilityText/*.json",
    "../../../../../public/locales/*/{npcTraitText,raidBossTraitText,mythicQuestTasks}.json",
  ],
  { eager: true, query: "?raw", import: "default" }
)

/** Every term the shipped rules text highlights: style names, damage profiles and link targets. */
function highlightedTerms() {
  const terms = new Set<string>()
  for (const file of Object.values(rulesText)) {
    // `styledName` is the game's styled trait name, which the app never renders.
    const text = file.replaceAll(/"styledName": ".*"/g, "")
    for (const [, style] of text.matchAll(/<style=\\?"?([^"\\<>{}]+)/gi))
      terms.add(style ?? "")
    for (const [, profile] of text.matchAll(/"damageProfile\w*": "(\w+)"/g))
      terms.add(`DMG_${profile}`)
    for (const [, link] of text.matchAll(/tooltip:Keywords\/(\w+)/g))
      terms.add(link ?? "")
  }
  return [...terms].filter((term) => !/^(?:stat(?:_|$)|faction_)/i.test(term))
}

describe("game keyword descriptions", () => {
  it("covers the same terms in every locale, each fully resolvable", () => {
    const ids = Object.keys(en).toSorted(compareCodeUnits)
    for (const [code, entries] of Object.entries(locales)) {
      expect(Object.keys(entries).toSorted(compareCodeUnits), code).toEqual(ids)
      for (const [id, entry] of Object.entries(entries)) {
        expect(entry.description, `${code}:${id}`).not.toBe("")
        for (const [, token] of entry.description.matchAll(/\{\[(.+?)\]\}/g))
          expect(entry.variables, `${code}:${id}`).toHaveProperty(token ?? "")
      }
    }
  })

  it("describes every highlighted term, or lists it as a gap", () => {
    const uncovered = highlightedTerms().filter((term) => !(term in en))
    expect(uncovered.toSorted(compareCodeUnits)).toEqual(
      gaps.toSorted(compareCodeUnits)
    )
  })

  it("carries the game's localized text and values", () => {
    expect(de.Debuff_Pinned.name).toBe("Unterdrückt")
    for (const locale of [de, es, fr])
      expect(locale.Healing.description).not.toBe(en.Healing.description)
    expect(en.DMG_Flame.variables.piercingDmgPct).toEqual([25])
    const [chaos] = en.Aliance_Chaos.variables.FACTIONS
    expect(chaos).toContain("Black Legion")
    expect(chaos).toContain("Death Guard")
    expect(chaos).not.toMatch(/Ultramarines|Necrons|Lost and the Damned/)
  })
})
