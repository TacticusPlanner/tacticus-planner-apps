import { describe, expect, it } from "vitest"

import { compareCodeUnits } from "../../lib"

import de from "../../../../../public/locales/de/battleBoard.json"
import en from "../../../../../public/locales/en/battleBoard.json"
import es from "../../../../../public/locales/es/battleBoard.json"
import fr from "../../../../../public/locales/fr/battleBoard.json"

function leaves(value: unknown, prefix = ""): [string, unknown][] {
  if (typeof value !== "object" || value === null) return [[prefix, value]]
  return Object.entries(value).flatMap(([key, child]) =>
    leaves(child, prefix ? `${prefix}.${key}` : key)
  )
}

const placeholders = (text: unknown) =>
  (String(text).match(/\{\{\w+\}\}/g) ?? []).toSorted(compareCodeUnits)

const english = new Map(leaves(en))

describe("battle board translations", () => {
  it.each(Object.entries({ de, es, fr }))(
    "keeps %s aligned with English keys and placeholders, and translated",
    (_locale, resource) => {
      const translated = new Map(leaves(resource))
      expect([...translated.keys()].toSorted(compareCodeUnits)).toEqual(
        [...english.keys()].toSorted(compareCodeUnits)
      )
      for (const [key, text] of translated) {
        expect(String(text).trim(), key).not.toBe("")
        expect(placeholders(text), key).toEqual(placeholders(english.get(key)))
        expect(text, key).not.toBe(english.get(key))
      }
    }
  )
})
