import { describe, expect, it } from "vitest"

import de from "../../../../../public/locales/de/dailies.json"
import en from "../../../../../public/locales/en/dailies.json"
import es from "../../../../../public/locales/es/dailies.json"
import fr from "../../../../../public/locales/fr/dailies.json"

// Players and the game call these events HSE and HRE in every language, so the
// tab labels stay the community acronyms; only the spelled-out descriptions are translated.
describe("event acronym tab labels", () => {
  it.each(Object.entries({ de, es, fr }))(
    "%s keeps the English HSE and HRE acronyms",
    (_locale, translated) => {
      expect(translated.tabs.hse).toBe(en.tabs.hse)
      expect(translated.tabs.hre).toBe(en.tabs.hre)
      expect(translated.tabs.hseDescription).not.toBe(en.tabs.hseDescription)
      expect(translated.tabs.hreDescription).not.toBe(en.tabs.hreDescription)
    }
  )
})
