import { describe, expect, it } from "vitest"

import de from "../../../../../public/locales/de/privacy.json"
import en from "../../../../../public/locales/en/privacy.json"
import es from "../../../../../public/locales/es/privacy.json"
import fr from "../../../../../public/locales/fr/privacy.json"

describe("the notice on raid access", () => {
  it("says readiness is a shared estimate by default, who sees it, and how to stop it", () => {
    const { body } = en.sections.guildRaidAccess
    expect(body).toContain("are shown to their guild by default")
    expect(body).toContain("as an estimate")
    expect(body).toContain("see them by name")
    expect(body).toContain("others see only the guild's totals")
    expect(body).toContain("turn this off for themselves in Guild Settings")
    // The access levels and their defaults stay.
    expect(body).toContain("By default, Officers read every member's hits")
  })

  it("is translated", () => {
    const bodies = [en, de, es, fr].map(
      (notice) => notice.sections.guildRaidAccess.body
    )
    expect(new Set(bodies).size).toBe(4)
    const [english = 0, ...others] = bodies.map((body) => body.length)
    for (const length of others) expect(length).toBeGreaterThan(english * 0.8)
  })
})
