// Generator for the game's own descriptions of the terms its rules text highlights:
//   public/locales/{en,de,es,fr}/gameKeywords.json   term -> { name?, description, variables }
//   public/locales/en/gameKeywordGaps.json           sorted highlighted styles with no description
//
// A term is the style name the rules text wraps it in (`<style="Debuff_Pinned">Suppresses</style>`), or
// the target of the game's own `<link="tooltip:Keywords/X">` around it. Source: the pinned data-mines
// commit (datamine/REF, see scripts/datamine.mjs): the language files' `Keywords/*` and `Traits/*`
// entries, with pierce ratios, alliance factions and shared effect values filled in from the game config.
//
// The styles in use are read from the committed rules text, so run this after
// generate-ability-text-i18n.mjs, generate-raid-boss-i18n.mjs and generate-game-names-i18n.mjs, and
// commit the output. It exits non-zero when a highlighted style has no description and is not in
// KNOWN_GAPS, or when a known gap is described or no longer used, so a refresh notices both.
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { format, resolveConfig } from "prettier"

import { ensureDatamine } from "./datamine.mjs"
import { traitVariablesFrom } from "./trait-variables.mjs"

const here = dirname(fileURLToPath(import.meta.url))
const datamine = ensureDatamine()
const localesDir = resolve(here, "../public/locales")

const LOCALES = ["en", "de", "es", "fr"]

// Highlighted styles the game describes nowhere. Update it deliberately when a refresh changes one.
const KNOWN_GAPS = new Set([
  "BUFF_no_underscore", // names of other abilities' effects
  "KEY", // only explained through its link
  "Object2",
  "Rarity_Mythic",
  "Resource_Gold",
  "Resource_MachinesOfWarAmmo",
  "Summon2", // names of summoned units
])

// Styles whose description sits under a key the matching below can't derive.
const ALIASES = {
  Aliance_Chaos: "Keywords/Alliance_Chaos",
  Aliance_Imperial: "Keywords/Alliance_Imperial",
  Aliance_Xenos: "Keywords/Alliance_Xenos",
  Character: "Keywords/NonCharacter", // defines both characters and non-characters
  DMG_Direct: "Keywords/DMG_DirectDamage",
  DMG_Heavy: "Keywords/DMG_HeavyRound",
  Mk_Gravis: "Traits/MkXGravis",
  MoW: "Traits/MachineOfWar",
  Piercing_Ratio: "Keywords/PierceRatio",
  Regenerate: "Keywords/Restore",
  Terminator_Armor: "Traits/TerminatorArmour",
  Tile_Floe: "Keywords/TileIce",
}

// The game's name for a status effect or hex, where it has one. Any other term is headed by its own
// wording in the text.
const NAME_KEYS = {
  Buff_Infiltrate: "UnitEffects/Infiltrate_UnitEffect_Name",
  Buff_MachineVengeance: "UnitEffects/MachineVengeance_Name",
  Buff_Overwatching: "UnitEffects/Overwatch_AutoAttack_Name",
  Debuff_Markerlight: "UnitEffects/Markerlight_Name",
  Debuff_Neuroparasite: "Abilities/Neuroparasite_Name",
  Debuff_Pinned: "UnitEffects/Pinned_Name",
  Debuff_Poisoned: "UnitEffects/Poisoned_Name",
  Debuff_Revealed: "UnitEffects/Revealed_Name",
  Debuff_Stunned: "UnitEffects/Stunned_Name",
  Debuff_Taunted: "UnitEffects/Taunted_CantUseAbility_Name",
  Effect_Fire: "UnitEffects/Fire_Name",
  Effect_Ice: "UnitEffects/Ice_Name",
  Tile_Contamination: "UnitEffects/Contaminated_Name",
  Tile_DespoiledGround: "UnitEffects/DespoiledGround_Name",
  Tile_Floe: "Tiles/BrokenIce",
  Tile_Grass: "Tiles/DryBush",
  Tile_Trench: "Tiles/Trench",
}

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"))
const config = (path) => readJson(`${datamine}/raw/gameconfig/${path}`)

const languages = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    readJson(`${datamine}/raw/languages/${locale}.json`),
  ])
)
const term = (locale, key) => languages[locale][key] ?? languages.en[key]
// Generated for the rest of the app, so a faction reads the same everywhere.
const factionNames = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    readJson(`${localesDir}/${locale}/factions.json`),
  ])
)
const damageProfiles = config("units/damageProfiles.json")
const factions = config("units/factions.json")
const globalValues = config("globalValues.json")
const { unitEffectVariables } = globalValues
const traitVariables = traitVariablesFrom(globalValues)

// ---- terms in use ------------------------------------------------------------------------------------

const STYLE_RE = /<style="?([^"<>{}]+)"?>/gi
const LINK_RE = /<link="tooltip:Keywords\/([^"]+)">/gi

const styles = new Set()
const links = new Set()

function scan(text) {
  for (const [, style] of text.matchAll(STYLE_RE)) styles.add(style)
  for (const [, link] of text.matchAll(LINK_RE)) links.add(link)
}
function scanEntries(entries) {
  for (const entry of Object.values(entries)) {
    scan(typeof entry === "string" ? entry : entry.description)
    // `<style={[DamageProfileTypeStyle]}>` takes its style from the ability's damage profile.
    for (const [key, value] of Object.entries(entry.constants ?? {}))
      if (/^damageProfile(_\d+)?$/.test(key.trim())) styles.add(`DMG_${value}`)
  }
}

for (const locale of LOCALES) {
  const dir = `${localesDir}/${locale}`
  for (const folder of ["npcAbilityText", "raidBossAbilityText"])
    for (const file of readdirSync(`${dir}/${folder}`))
      scanEntries(readJson(`${dir}/${folder}/${file}`))
  for (const file of ["npcTraitText", "raidBossTraitText", "mythicQuestTasks"])
    scanEntries(readJson(`${dir}/${file}.json`))
}

// ---- descriptions ------------------------------------------------------------------------------------

const normalize = (name) => name.replaceAll("_", "").toLowerCase()
const byNormalizedName = (pattern) =>
  new Map(
    Object.keys(languages.en)
      .map((key) => [pattern.exec(key)?.[1], key])
      .filter(([name]) => name)
      .map(([name, key]) => [normalize(name), key])
  )
const keywordKeys = byNormalizedName(/^Keywords\/(.+)$/)
const traitKeys = byNormalizedName(/^Traits\/(.+)_Description$/)

/** The language key of a style's description, or undefined when the game has none. */
function descriptionKey(style) {
  const alias = ALIASES[style]
  if (alias) return alias.startsWith("Traits/") ? `${alias}_Description` : alias
  const [, prefix, rest] = /^(Debuff|Buff|Effect|Tile)_(.+)$/.exec(style) ?? []
  const candidates =
    prefix === "Debuff" || prefix === "Buff"
      ? [`UnitEffect_${rest}`, rest]
      : prefix
        ? [`${prefix}${rest}`]
        : [style]
  for (const name of candidates) {
    const key = keywordKeys.get(normalize(name))
    if (key) return key
  }
  return prefix ? undefined : traitKeys.get(normalize(style))
}

const TOKEN_RE = /\{\[(.+?)\]\}/g
const lowerFirst = (text) => text[0].toLowerCase() + text.slice(1)

/** The value of one `{[token]}` in the description under `key`. */
function valueOf(token, key, locale) {
  if (token === "piercingDmgPct")
    return damageProfiles[key.replace("Keywords/DMG_", "")]?.PiercingRatio
  if (token === "FACTIONS") {
    const alliance = key.replace("Keywords/Alliance_", "")
    return Object.entries(factions)
      .filter(
        ([, faction]) =>
          faction.traits?.includes(alliance) && !faction.collectionFaction
      )
      .map(([id]) => factionNames[locale][id])
      .join(", ")
  }
  const trait = /^Traits\/(.+)_Description$/.exec(key)?.[1]
  if (trait) return traitVariables(trait)[token]?.[0]
  return unitEffectVariables[lowerFirst(token)]
}

/** The game's name for a term, or undefined: the popup is then headed by the wording in the text. */
function nameOf(style, key, locale) {
  const damageType = /^Keywords\/DMG_(.+)$/.exec(key)?.[1]
  if (damageType) return term(locale, `S/${damageType}_Dmg`)
  const nameKey = key.startsWith("Traits/")
    ? key.replace(/_Description$/, "_Name")
    : NAME_KEYS[style]
  return nameKey && term(locale, nameKey)
}

function entryOf(id, key, locale) {
  // `S/…` references render empty in the app; drop them with the blank line before them.
  const description = term(locale, key)
    .replaceAll(/\s*\{\[S\/[^\]]+\]\}/g, "")
    .trim()
  const variables = {}
  for (const [, token] of description.matchAll(TOKEN_RE)) {
    const value = valueOf(token, key, locale)
    if (value === undefined || value === "")
      throw new Error(`${key} (${locale}): no value for {[${token}]}`)
    variables[token] = [value]
  }
  const name = nameOf(id, key, locale)
  return { ...(name ? { name } : {}), description, variables }
}

const keywords = Object.fromEntries(LOCALES.map((locale) => [locale, {}]))
const add = (id, key) => {
  for (const locale of LOCALES) keywords[locale][id] = entryOf(id, key, locale)
}

// Stats, factions (unit and faction names) are colours, not terms.
const isTerm = (style) => !/^(stat(_|$)|faction_)/i.test(style)

const gaps = []
for (const style of [...styles].filter(isTerm).sort()) {
  const key = descriptionKey(style)
  if (!key) {
    gaps.push(style)
    continue
  }
  add(style, key)
}
for (const link of [...links].sort()) {
  if (!languages.en[`Keywords/${link}`]) gaps.push(link)
  else add(link, `Keywords/${link}`)
}

// ---- write -------------------------------------------------------------------------------------------

const prettierOptions = await resolveConfig(`${localesDir}/en/common.json`)
const writeJson = async (path, value) =>
  writeFileSync(
    path,
    await format(JSON.stringify(value, null, 2), {
      ...prettierOptions,
      filepath: path,
    })
  )

for (const locale of LOCALES)
  await writeJson(`${localesDir}/${locale}/gameKeywords.json`, keywords[locale])
await writeJson(`${localesDir}/en/gameKeywordGaps.json`, gaps)

// ---- report ------------------------------------------------------------------------------------------

console.log(`gameKeywords: ${Object.keys(keywords.en).length} terms per locale`)
const newGaps = gaps.filter((style) => !KNOWN_GAPS.has(style))
const closedGaps = [...KNOWN_GAPS].filter((style) => !gaps.includes(style))
for (const style of newGaps)
  console.log(`  NEW GAP   ${style}: highlighted, but the game has no text`)
for (const style of closedGaps)
  console.log(`  CLOSED    ${style}: described or unused, drop from KNOWN_GAPS`)
if (newGaps.length > 0 || closedGaps.length > 0) process.exitCode = 1
