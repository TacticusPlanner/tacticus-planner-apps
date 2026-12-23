import { describe, expect, it } from "vitest"

import { compareCodeUnits } from "../../lib"

import deCommon from "../../../../../public/locales/de/common.json"
import de from "../../../../../public/locales/de/guildPerformance.json"
import enCommon from "../../../../../public/locales/en/common.json"
import en from "../../../../../public/locales/en/guildPerformance.json"
import esCommon from "../../../../../public/locales/es/common.json"
import es from "../../../../../public/locales/es/guildPerformance.json"
import frCommon from "../../../../../public/locales/fr/common.json"
import fr from "../../../../../public/locales/fr/guildPerformance.json"

function leaves(value: unknown, prefix = ""): [string, unknown][] {
  if (typeof value !== "object" || value === null) return [[prefix, value]]
  return Object.entries(value).flatMap(([key, child]) =>
    leaves(child, prefix ? `${prefix}.${key}` : key)
  )
}

const placeholders = (text: unknown) =>
  (String(text).match(/\{\{\w+\}\}/g) ?? []).toSorted(compareCodeUnits)

/**
 * The Guild Raid copy that lives in `common.json`: its nav group and pages, the capture failure, and
 * Guild Settings' Raid defaults card with its tour step.
 */
const commonPerformance = (locale: typeof enCommon) => ({
  group: locale.guild.groups.guildRaid,
  yourOverview: locale.guild.tabs.raidYourOverview,
  yourOverviewDescription: locale.guild.tabs.raidYourOverviewDescription,
  damage: locale.guild.tabs.raidDamage,
  damageDescription: locale.guild.tabs.raidDamageDescription,
  leaderboard: locale.guild.tabs.raidLeaderboard,
  leaderboardDescription: locale.guild.tabs.raidLeaderboardDescription,
  loops: locale.guild.tabs.raidLoops,
  loopsDescription: locale.guild.tabs.raidLoopsDescription,
  performance: locale.guild.tabs.raidPerformance,
  performanceDescription: locale.guild.tabs.raidPerformanceDescription,
  overview: locale.guild.tabs.raidOverview,
  overviewDescription: locale.guild.tabs.raidOverviewDescription,
  history: locale.guild.tabs.raidHistory,
  historyDescription: locale.guild.tabs.raidHistoryDescription,
  readinessCard: locale.guild.raidReadiness,
  captureFailed: locale.capture.failed,
  raidDefaults: locale.guild.raidDefaults,
  tourRaidDefaults: locale.tour.guild.steps.raidDefaults,
})

const sources = {
  guildPerformance: { en, translated: { de, es, fr } },
  common: {
    en: commonPerformance(enCommon),
    translated: {
      de: commonPerformance(deCommon),
      es: commonPerformance(esCommon),
      fr: commonPerformance(frCommon),
    },
  },
}

// Placeholder-only formats, and words that read the same in a translation: Boss and Prime (game
// words), Live (de), Team and Tokens (de), Place and Page (fr), PI (the page's own term), Total and
// Max % (es, fr), Boss / prime (fr).
const SAME_AS_ENGLISH = new Set([
  "chips.live",
  "damage.col.comp",
  "damage.detailCaption",
  "damage.namesMore",
  "damage.raritySet",
  "damage.slot.boss",
  "filters.encounter.All",
  "filters.encounter.Boss",
  "filters.encounter.Primes",
  "filters.code.Common",
  "filters.code.Epic",
  "filters.code.Legendary",
  "filters.code.Mythic",
  "filters.code.Rare",
  "filters.code.Uncommon",
  "filters.setPick",
  "history.table.pi",
  "hitFilters.chip.between",
  "hitFilters.chip.two",
  "hitFilters.chip.more",
  "hitFilters.column.team",
  "leaderboard.primes",
  "loops.cardTitle",
  "loops.dialog.boss",
  "loops.legend.boss",
  "loops.tiles.raritySet",
  "loops.tokensValue",
  "performance.breakdown.encounter",
  "performance.breakdown.pi",
  "performance.charts.max.short",
  "performance.charts.pi.short",
  "performance.charts.total.short",
  "performance.pi",
  "performance.player.pi",
  "placement.label",
  "raidDefaults.pages.tokens",
  "raidDefaults.visibility.page",
  "readiness.count",
  "readiness.tiles.ofSlots",
  "summary.parts.encounters.Boss",
  "summary.parts.encounters.Primes",
  "summary.pick",
  "team.label",
  "tokens.cell",
  "tokens.legend.above",
  "tokens.legend.around",
])

// Words that read the same in one language only: Name, "in 4h" and Teams (de).
const SAME_AS_ENGLISH_IN: Partial<Record<string, ReadonlySet<string>>> = {
  de: new Set(["readiness.columns.teams", "readiness.in", "tokens.sort.name"]),
}

describe.each(Object.entries(sources))(
  "Guild Performance translations: %s",
  (_name, source) => {
    const english = new Map(leaves(source.en))

    it.each(Object.entries(source.translated))(
      "keeps %s aligned with English keys and placeholders",
      (_locale, resource) => {
        const translated = new Map(leaves(resource))
        expect([...translated.keys()].toSorted(compareCodeUnits)).toEqual(
          [...english.keys()].toSorted(compareCodeUnits)
        )
        for (const [key, text] of translated) {
          expect(typeof text, key).toBe("string")
          expect(String(text).trim(), key).not.toBe("")
          expect(placeholders(text), key).toEqual(
            placeholders(english.get(key))
          )
        }
      }
    )

    it.each(Object.entries(source.translated))(
      "actually translates %s",
      (locale, resource) => {
        const copied = leaves(resource)
          .filter(([key, text]) => english.get(key) === text)
          .map(([key]) => key)
          .filter((key) => !SAME_AS_ENGLISH.has(key))
          .filter((key) => !SAME_AS_ENGLISH_IN[locale]?.has(key))
        expect(copied).toEqual([])
      }
    )
  }
)
