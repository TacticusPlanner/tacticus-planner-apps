// Generator for the game-name i18n namespaces, id -> the game's own term, in every locale:
//   public/locales/{en,de,es,fr}/upgrades.json          upgrade material id -> name
//   public/locales/{en,de,es,fr}/abilities.json         ability id          -> name
//   public/locales/{en,de,es,fr}/equipmentItems.json    equipment item id   -> name
//   public/locales/{en,de,es,fr}/characters.json        character id        -> short name
//   public/locales/{en,de,es,fr}/mows.json              MoW id              -> short name
//   public/locales/{en,de,es,fr}/traits.json            trait id            -> name
//   public/locales/{en,de,es,fr}/factions.json          faction id          -> name
//   public/locales/{en,de,es,fr}/npcs.json              NPC variation id    -> name
//   public/locales/{en,de,es,fr}/guildWarZones.json     Guild War zone visual id -> name
//   public/locales/{en,de,es,fr}/guildWarTiers.json     Guild War zone tier id   -> name
//   public/locales/{en,de,es,fr}/guildWarBuffs.json     Guild War buff id        -> name
//   public/locales/{en,de,es,fr}/guildWarBuffDescriptions.json
//                                                        Guild War buff id -> the game's description, its
//                                                        {[variable]} slots kept for the page to fill
//   public/locales/{en,de,es,fr}/terrain.json           battle board tile id (and HighGround) -> name
//   public/locales/{en,de,es,fr}/terrainDescriptions.json
//                                                        battle board tile id (and HighGround) -> the game's
//                                                        description of what it does, where it has one
//   public/locales/{en,de,es,fr}/mythicQuestTasks.json  task loca key       -> template
//   public/locales/{en,de,es,fr}/eventMissions.json     seasonal event mission task templates, chain names,
//                                                        game modes and event names ({ tasks, chains, gameModes,
//                                                        events })
//   public/locales/{en,de,es,fr}/hreTaskHints.json      HRE mission task loca key -> the game's hint
//                                                        (the in-game task details minus the objective)
//   public/locales/{en,de,es,fr}/unitSearchNames.json   character/MoW id    -> other names to search by
//   public/locales/{en,de,es,fr}/progression.json       ranks and rarities (en also keeps its hand-written short forms)
//   public/locales/{en,de,es,fr}/gameUi.json            the game's own names for the screens and tabs a page
//                                                        mirrors (Inventory > Upgrades / Ascension; Inventory > Items, item
//                                                        slots, Reclaim)
//   public/locales/{en,de,es,fr}/offerTitles.json       paid offer (real-money product) id -> the title the game's
//                                                        shop shows for it, where it has one
//
// Source: the pinned data-mines commit (datamine/REF, see scripts/datamine.mjs): the game config names
// the ids, the game's language files name them. A term missing in one locale falls back to English.
// datamine/curated-names.json adds the few ids and terms the game lacks or gets wrong; a curated term
// wins in the locales it gives and is the fallback for the rest. Re-run after every
// `pnpm datamine:pull` and commit the four locale directories' files.
//
// The script prints every id that has no term anywhere (the game's or a curated one) and exits non-zero,
// writing nothing, if there is one, so a refresh that adds an unnamed id is noticed.
import { readFileSync, writeFileSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { format, resolveConfig } from "prettier"

import { ensureDatamine } from "./datamine.mjs"

const here = dirname(fileURLToPath(import.meta.url))
const datamine = ensureDatamine()
const localesDir = resolve(here, "../public/locales")

const LOCALES = ["en", "de", "es", "fr"]

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"))
const config = (path) => readJson(`${datamine}/raw/gameconfig/${path}`)
const languages = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    readJson(`${datamine}/raw/languages/${locale}.json`),
  ])
)
const curated = readJson(resolve(here, "../datamine/curated-names.json"))

// ---- ids and their language keys ---------------------------------------------------------------------

const lineup = Object.entries(config("units/lineup.json"))
const isMow = ([, unit]) => unit.traits?.includes("MachineOfWar")
const items = config("items.json")
const npcs = config("units/npc.json")
const guildWarSeasons = Object.values(
  readJson(`${datamine}/raw/globalconfig/guildWar.json`).guildWarSeasonConfigs
)
const guildWarBuffs = Object.fromEntries(
  guildWarSeasons.flatMap((season) => Object.entries(season.buffs ?? {}))
)

/** The `mythic_*` quests' task loca keys, wherever they sit in the quest groups. */
function mythicTaskKeys(node, keys = new Set()) {
  if (Array.isArray(node)) {
    for (const child of node) mythicTaskKeys(child, keys)
  } else if (node && typeof node === "object") {
    if (String(node.name ?? "").startsWith("mythic_")) {
      for (const task of node.tasks ?? []) keys.add(task.locaKey)
    }
    for (const child of Object.values(node)) mythicTaskKeys(child, keys)
  }
  return keys
}

/** The seasonal event quest groups (daily, free and premium chains) — the missions of event shops. */
const SEASONAL_QUEST_GROUPS = [
  "seasonal_daily",
  "seasonal_seasonal",
  "seasonal_seasonal_premium",
]
const seasonalQuests = SEASONAL_QUEST_GROUPS.flatMap(
  (group) => config("quests/groups.json")[group]?.quests ?? []
)
/** The Hero Release Event chains (game update 1.45 on): only their task texts are read. */
const HRE_QUEST_GROUPS = [
  "hre_free_chain",
  "hre_premium_week1",
  "hre_premium_week2",
]
const hreQuests = HRE_QUEST_GROUPS.flatMap(
  (group) => config("quests/groups.json")[group]?.quests ?? []
)
const seasonalTasks = [...seasonalQuests, ...hreQuests].flatMap(
  (quest) => quest.tasks ?? []
)
/** Task name -> its loca key (`TraverseHexes` -> `TraverseHexes_description`). */
const seasonalTaskKeys = new Map(
  seasonalTasks.map((task) => [task.name, task.locaKey])
)
/** Chain name keys of the free and premium chains (`October2026FreeMissionChain`). */
const seasonalChainKeys = [
  ...new Set(
    seasonalQuests
      .filter((quest) => quest.category === "seasonal" && quest.locaKey)
      .map((quest) => quest.locaKey)
  ),
]
/** Game modes the seasonal tasks name (`gameMode` / `gameModes` parameters). */
const seasonalGameModes = [
  ...new Set(
    seasonalTasks.flatMap((task) => {
      const parameters = task.taskParameters ?? {}
      return [parameters.gameMode, ...(parameters.gameModes ?? [])].filter(
        Boolean
      )
    })
  ),
]

/** A game description as plain text: its style tags dropped, and the lines that only pull in another
 *  text (`{[S/AbilityDamageExplanation]}`) left out. Its `{[variable]}` slots stay. */
function gameDescription(text) {
  return text
    .replaceAll(/<\/?style[^>]*>/g, "")
    .split("\n")
    .filter((line) => !/^\s*\{\[S\/[^\]]*\]\}\s*$/.test(line))
    .join("\n")
    .trim()
}

/** Ids named by `<prefix><id><suffix>` English keys. */
const idsOfKeys = (prefix, suffix) =>
  Object.keys(languages.en)
    .filter((key) => key.startsWith(prefix) && key.endsWith(suffix))
    .map((key) => key.slice(prefix.length, key.length - suffix.length))

/** The game's language keys naming and describing each battle board terrain (see `terrain`). */
const TERRAIN_TEXT = {
  Grass: { name: "Tiles/Grass", description: "Tiles/GrassDescription" },
  DryBush: { name: "Tiles/DryBush", description: "Keywords/TileGrass" },
  Swamp: { name: "Tiles/Swamp", description: "Keywords/TileRazorwire" },
  Trench: { name: "Tiles/Trench", description: "Keywords/TileTrench" },
  BrokenIce: {
    name: "Tiles/BrokenIce",
    description: "Tiles/BrokenIceDescription",
  },
  Bridge: { name: "Tiles/Bridge", description: "Tiles/BridgeDescription" },
  FirstAid: { name: "Tiles/FirstAid" },
  Shrub: { name: "Tiles/Shrub" },
  Water: { name: [] },
  Block: { name: [] },
  HighGround: {
    name: "UI/DamageInfoHud_Detailed_ElevationBonus_Tooltip_Title",
    description: "Tips/tip_Elevation",
  },
}

const NAMESPACES = {
  upgrades: {
    ids: Object.keys(config("upgrades.json")),
    key: (id) => `Upgrades/${id}_name`,
  },
  // Only abilities the game names: the rest are internal (environment effects, enhancements…).
  abilities: {
    ids: Object.keys(config("units/abilities.json")).filter(
      (id) => `Abilities/${id}_Name` in languages.en
    ),
    key: (id) => `Abilities/${id}_Name`,
  },
  // A handful of items have no term; the game's own config name is all there is.
  equipmentItems: {
    ids: Object.keys(items),
    key: (id) => `Items/${id}_name`,
    fallback: (id) => items[id].name,
  },
  characters: {
    ids: lineup.filter((entry) => !isMow(entry)).map(([id]) => id),
    key: (id) => `Units/${id}_ExtraShortName`,
  },
  mows: {
    ids: lineup.filter(isMow).map(([id]) => id),
    key: (id) => `Units/${id}_ExtraShortName`,
  },
  traits: {
    ids: idsOfKeys("Traits/", "_Name"),
    key: (id) => `Traits/${id}_Name`,
  },
  factions: {
    ids: Object.keys(config("units/factions.json")),
    key: (id) => `UnitDetails/Faction_${id}`,
  },
  // A regular NPC has its own Units/ name; a boss or hero-like NPC (and debris) has none and shows as
  // the unit it looks like (`visualId`), by that unit's displayed name; the config name is the last resort.
  npcs: {
    ids: Object.keys(npcs),
    key: (id) => {
      const visual = npcs[id].visualId
      return [
        `Units/${id}_Name`,
        ...(visual
          ? ["_ExtraShortName", "_ShortName", "_Name"].map(
              (suffix) => `Units/${visual}${suffix}`
            )
          : []),
      ]
    },
    fallback: (id) => npcs[id].name,
  },
  // Every season's zone kinds (`visualId`: trenches, armory…), by the game's long zone name.
  guildWarZones: {
    ids: [
      ...new Set(
        guildWarSeasons.flatMap((season) =>
          Object.values(season.zoneTypeConfigs ?? {}).map(
            (zone) => zone.visualId
          )
        )
      ),
    ],
    key: (id) => `UI/GuildWars_WarZone_${id}`,
  },
  guildWarTiers: {
    ids: [
      ...new Set(
        guildWarSeasons.flatMap((season) =>
          (season.zoneTiers ?? []).map((tier) => tier.zoneTierId)
        )
      ),
    ],
    key: (id) => `UI/GuildWars_WarZoneTierType_${id}`,
  },
  // A buff (EnvArmourSupplies_Regional) is named by the ability it applies (EnvArmourSupplies).
  guildWarBuffs: {
    ids: Object.keys(guildWarBuffs),
    key: (id) => `Abilities/${guildWarBuffs[id].abilityId}_Name`,
  },
  // The game's own description of what a buff does. Optional: a buff the game describes nowhere has none.
  guildWarBuffDescriptions: {
    ids: Object.keys(guildWarBuffs),
    key: (id) =>
      `Abilities/${guildWarBuffs[id].abilityId}_CurrentLevelDescription`,
    optional: true,
    clean: gameDescription,
  },
  // A battle board hex's terrain (`TileId` as the board config names it), as the game's hex info names
  // it, plus `HighGround` for elevation. Water and Block have no game name (curated).
  terrain: {
    ids: Object.keys(TERRAIN_TEXT),
    key: (id) => TERRAIN_TEXT[id].name,
  },
  // What a terrain does, in the game's words. Its glossary text (`Keywords/Tile*`) where the hex
  // info's own text has `{[variable]}` slots; none for the few the game only describes with slots.
  terrainDescriptions: {
    ids: Object.keys(TERRAIN_TEXT),
    key: (id) => TERRAIN_TEXT[id].description ?? [],
    optional: true,
    clean: gameDescription,
  },
  mythicQuestTasks: {
    ids: [...mythicTaskKeys(config("quests/groups.json"))],
    key: (id) => `Quests/${id}`,
  },
  // Folded into the nested `eventMissions` namespace below; never written on their own.
  eventMissionTasks: {
    ids: [...seasonalTaskKeys.keys()],
    key: (id) => `Quests/${seasonalTaskKeys.get(id)}`,
  },
  eventMissionChains: {
    ids: seasonalChainKeys,
    key: (id) => `Quests/${id}`,
  },
  eventMissionGameModes: {
    ids: seasonalGameModes,
    key: (id) => `Quests/Quest_GameMode_${id}`,
  },
}

// ---- resolve -----------------------------------------------------------------------------------------

const unnamed = []
const tables = {}

for (const [
  namespace,
  { ids, key, fallback, optional, clean },
] of Object.entries(NAMESPACES)) {
  const overrides = curated[namespace] ?? {}
  const values = overrides.values ?? {}
  const allIds = [
    ...new Set([
      ...ids,
      ...Object.keys(overrides.extraIds ?? {}),
      ...Object.keys(values),
    ]),
  ].sort()
  tables[namespace] = Object.fromEntries(LOCALES.map((locale) => [locale, {}]))
  for (const id of allIds) {
    // `key` gives one language key, or several tried in order.
    const game = (locale) =>
      [key(id)]
        .flat()
        .map((k) =>
          languages[locale][k]?.replace(/[\u200B-\u200D\uFEFF]/g, "").trim()
        )
        .map((term) => (term && clean ? clean(term) : term))
        .find(Boolean)
    for (const locale of LOCALES) {
      const term =
        values[id]?.[locale] ??
        game(locale) ??
        values[id]?.en ??
        game("en") ??
        fallback?.(id)
      if (term === undefined) {
        if (locale === "en" && !optional) unnamed.push(`${namespace}/${id}`)
        continue
      }
      tables[namespace][locale][id] = term
    }
  }
}

// An id with no term fails the run before any file is touched, so the committed files stay complete.
if (unnamed.length > 0) {
  for (const id of unnamed) console.log(`  NO TERM   ${id}`)
  process.exit(1)
}

// ---- event missions ----------------------------------------------------------------------------------

// One nested namespace for the event shop's Missions: `tasks.<taskName>` and `chains.<chainKey>` are the
// game's templates ({[TARGET_AMOUNT]}, {[GAME_MODE]}, {[CHAIN_POSITION]}… and <style> tags kept; the page
// fills and strips them), `gameModes.<mode>` the names {[GAME_MODE]} takes.
// `events.<EventKey>` is the seasonal event's own name (`SeasonalEvents/name_november_2026` -> key
// `November2026`), which names an event shop the calendar has not dated yet (it has no definition).
const SEASONAL_EVENT_NAME = /^SeasonalEvents\/name_([a-z]+)_(\d{4})$/
const seasonalEventNames = (locale) =>
  Object.fromEntries(
    Object.keys(languages.en)
      .map((key) => [key, SEASONAL_EVENT_NAME.exec(key)])
      .filter(([, match]) => match)
      .map(([key, [, month, year]]) => [
        `${month[0].toUpperCase()}${month.slice(1)}${year}`,
        languages[locale][key] || languages.en[key],
      ])
      .sort(([a], [b]) => a.localeCompare(b))
  )
tables.eventMissions = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    {
      tasks: tables.eventMissionTasks[locale],
      chains: tables.eventMissionChains[locale],
      gameModes: tables.eventMissionGameModes[locale],
      events: seasonalEventNames(locale),
    },
  ])
)
delete tables.eventMissionTasks
delete tables.eventMissionChains
delete tables.eventMissionGameModes

// ---- search names ------------------------------------------------------------------------------------

// The game shows a unit by its extra short name ("Nauseous", "Gulgortz"), but players know it by its
// short and full names too ("Nauseous Rotbone", "Boss Gulgortz", "Gulgortz Bulldoza"), the ones V1 showed.
// Unit searches match these as well, the English ones in every locale, so a name read on Discord or in
// V1 finds the unit whatever the language. The displayed term itself is left out: searches match it already.
const SEARCH_NAME_SUFFIXES = ["_ShortName", "_Name"]
const unitSearchNames = Object.fromEntries(
  LOCALES.map((locale) => [locale, {}])
)
for (const namespace of ["characters", "mows"]) {
  for (const id of Object.keys(tables[namespace].en)) {
    for (const locale of LOCALES) {
      const shown = tables[namespace][locale][id]
      const names = [
        ...new Set(
          [locale, "en"].flatMap((source) =>
            SEARCH_NAME_SUFFIXES.map(
              (suffix) =>
                // Some terms carry zero-width spaces, which would keep a duplicate apart.
                languages[source][`Units/${id}${suffix}`]
                  ?.replace(/[\u200B-\u200D\uFEFF]/g, "")
                  .trim() || ""
            )
          )
        ),
      ].filter((name) => name && name !== shown)
      if (names.length > 0) unitSearchNames[locale][id] = names
    }
  }
}
tables.unitSearchNames = unitSearchNames

// ---- progression -------------------------------------------------------------------------------------

// Ranks are the game's UnitDetails/Rank_<index> terms, shortened to the metal and numeral ("Stone Rank I"
// → "Stone I", "Steinrang I" → "Stein I") because the badges and chips are sized for the short form;
// rarities are the game's raw rarity names. Stars are never spelled out: the app shows a star icon and
// the count, and the hand-written English `short` templates ("Legendary 5★") name a progression where
// only text fits (accessible names, sentences); other locales fall back to them. Each locale's
// hand-written `unconfirmed` texts (predicted ranks and levels the game doesn't have yet) are kept.
const SHORT_RANK = {
  en: (term) => term.replace(/ Rank /, " "),
  de: (term) => term.replace(/rang /, " "),
  es: (term) => term.replace(/^Rango de /, ""),
  fr: (term) => term.replace(/^Rang (?:de |d')?/, ""),
}
const RANK_METALS = [
  "Stone",
  "Iron",
  "Bronze",
  "Silver",
  "Gold",
  "Diamond",
  "Adamantine",
]
const RANKS = RANK_METALS.flatMap((metal) =>
  [1, 2, 3].map((n) => `${metal}${n}`)
)
const RARITIES = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic"]
const ROMAN = ["I", "II", "III"]
const enProgression = readJson(`${localesDir}/en/progression.json`)
const handWrittenUnconfirmed = (locale) =>
  readJson(`${localesDir}/${locale}/progression.json`).unconfirmed

const progressionTerm = (locale, key) => {
  const term = (languages[locale][key] ?? languages.en[key])?.trim()
  if (!term) {
    console.log(`  NO TERM   progression/${key}`)
    process.exit(1)
  }
  return term
}
// A term the shortening does not reduce to "<metal> <numeral>" fails the run, so a reworded rank is noticed.
const shortRank = (locale, index) => {
  const term = progressionTerm(locale, `UnitDetails/Rank_${index}`).replace(
    /\s+/g,
    " "
  )
  const short = SHORT_RANK[locale](term)
  const numeral = ROMAN[index % 3]
  if (short === term || !new RegExp(`^\\S+ ${numeral}$`).test(short)) {
    console.log(`  BAD RANK  ${locale} ${term} -> ${short}`)
    process.exit(1)
  }
  return short.charAt(0).toLocaleUpperCase(locale) + short.slice(1)
}
const progression = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    {
      ...(locale === "en" ? { short: enProgression.short } : {}),
      ranks: Object.fromEntries(
        RANKS.map((rank, index) => [rank, shortRank(locale, index)])
      ),
      rarities: Object.fromEntries(
        RARITIES.map((rarity) => [
          rarity,
          progressionTerm(locale, `Upgrades/RarityName_Raw_${rarity}`),
        ])
      ),
      ...(handWrittenUnconfirmed(locale)
        ? { unconfirmed: handWrittenUnconfirmed(locale) }
        : {}),
    },
  ])
)
tables.progression = progression

// ---- HRE task hints ----------------------------------------------------------------------------------

// The in-game details of each HRE mission task (`MissionQuickLinks/TaskDetails_<locaKey>`), keyed by loca
// key, with only the hint: the first paragraph restates the objective the tracker already shows, so it
// is dropped (Severyn, 2026-11). A text in one paragraph drops its first line, or else its first
// sentence. Every variant of a task name the HRE chains use is kept (`DealDamageOfProfileType_Psychic_
// description`), since the client falls back from the served key to keys guessed from the task name.
// `{[TARGET_AMOUNT]}`-style placeholders and `<style>` markup are kept for the page; `<i>` is dropped.
// A text with no hint left is left out, so its objective shows no game hint.
const TASK_DETAILS = "MissionQuickLinks/TaskDetails_"
const hreTaskNames = new Set(
  Object.entries(config("quests/groups.json"))
    .filter(([group]) => /^hre\d+$/.test(group))
    .flatMap(([, group]) => group.quests ?? [])
    .flatMap((quest) => quest.tasks ?? [])
    .map((task) => task.name)
)
const hreHintKeys = Object.keys(languages.en)
  .filter((key) => key.startsWith(TASK_DETAILS))
  .map((key) => key.slice(TASK_DETAILS.length))
  .filter((id) => [...hreTaskNames].some((name) => id.startsWith(`${name}_`)))
  .sort()

/** The hint part of a task details text, or undefined when it only restates the objective. */
function hintOf(text) {
  const clean = text.replace(/[\u200B-\u200D\uFEFF\r]/g, "").trim()
  const paragraphs = clean.split(/\n[ \t]*\n/)
  const lines = clean.split("\n")
  const rest =
    paragraphs.length > 1
      ? paragraphs.slice(1).join("\n\n")
      : lines.length > 1
        ? lines.slice(1).join("\n")
        : /^.*?[.!?]\s+(.+)$/s.exec(clean)?.[1]
  const hint = rest?.replaceAll(/<\/?i>/g, "").trim()
  return hint || undefined
}

tables.hreTaskHints = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    Object.fromEntries(
      hreHintKeys
        .map((id) => {
          const text = languages[locale][`${TASK_DETAILS}${id}`]
          const hint =
            (text && hintOf(text)) ??
            hintOf(languages.en[`${TASK_DETAILS}${id}`])
          return [id, hint]
        })
        .filter(([, hint]) => hint)
    ),
  ])
)

// ---- game UI terms -----------------------------------------------------------------------------------

// A page that mirrors a game screen takes the screen's and its tabs' names from the game, in every
// locale (Severyn, 2026-11), rather than a translation of our own. Nested by page; each leaf is the
// game's language key. A key missing in a locale falls back to English; missing in English fails the run.
const GAME_UI = {
  inventory: {
    title: "UI/HomeScreen_Button_Inventory",
    tabs: {
      upgrades: "UI/InventoryScreen_Tabs_Upgrades",
      ascension: "UI/InventoryScreen_Tabs_Ascension",
    },
  },
  items: {
    // Inventory > Items, the game's tab the My game Items page mirrors.
    title: "UI/InventoryScreen_Tabs_Items",
    // The slot types (`itemType`), as the game's equip screen names them ("Crit Item").
    slots: {
      I_Crit: "UI/ItemSlot_I_Crit",
      I_Block: "UI/ItemSlot_I_Block",
      I_Booster_Crit: "UI/ItemSlot_I_Booster_Crit",
      I_Booster_Block: "UI/ItemSlot_I_Booster_Block",
      I_Defensive: "UI/ItemSlot_I_Defensive",
    },
    relic: "UI/ItemEquipmentPopup_Relics_Headline",
    relicItems: "UI/ItemEquipment_List_Header_Relic",
    reclaim: "UI/ItemEquipmentPopup_BurnPanel_Title",
    salvage: "Resources/dust_One",
    mythicSalvage: "Resources/mythicDust_One",
    gold: "Resources/gold_Plural",
  },
}

const gameUiTerm = (locale, key) => {
  const term = (languages[locale][key] ?? languages.en[key])?.trim()
  if (!term) {
    console.log(`  NO TERM   gameUi/${key}`)
    process.exit(1)
  }
  return term
}
const gameUiTerms = (locale, node) =>
  Object.fromEntries(
    Object.entries(node).map(([name, value]) => [
      name,
      typeof value === "string"
        ? gameUiTerm(locale, value)
        : gameUiTerms(locale, value),
    ])
  )
tables.gameUi = Object.fromEntries(
  LOCALES.map((locale) => [locale, gameUiTerms(locale, GAME_UI)])
)

// ---- offer titles -------------------------------------------------------------------------------------

// The game names an offer only through its shop view: the product's offers (`shop/offers.json`,
// `realMoneyProductId` or `productId`) each have views (`shop/productViewConfigs.json`, by offer id) whose layout
// (`shop/productViewLayoutConfigs.json`) gives a `HeaderTerm` — a `[term:<language key>]`, or a
// `{parameter}` the view's `Parameters` ("name=value") set to one. A few products name their term
// directly (`locaKey`). The title's own `{parameter}` and `{[PARAMETER]}` slots are filled from the
// same parameters (a hero's name: `hero_name=[term:Units/{unit_id}_ExtraShortName]`), in each locale.
// Its `<style>`, `<i>` and `<b>` markup is dropped. A title with a slot only the running game fills (the live event's name) is left out, as is a
// product with no title, so Library › Offers names those from the id. Only the shop's own placements
// count, not the home screen's carousels and popups: those word a few titles differently, and the
// battle pass carousel shows the premium pass as the "Ultimate Pass".
const realMoneyProducts = config("shop/realMoneyProducts.json")
const shopOffers = config("shop/offers.json")
const productViews = config("shop/productViewConfigs.json")
const productLayouts = config("shop/productViewLayoutConfigs.json")

// A shop offer sells a real-money product (`realMoneyProductId`) or a `shop/products.json` product
// (`productId`: Blackstone Week, loyalty currency, calendar free days), which Library › Offers lists too.
const offersByProduct = new Map()
for (const offer of shopOffers) {
  const productId = offer.realMoneyProductId || offer.productId
  if (!productId) continue
  const list = offersByProduct.get(productId) ?? []
  list.push(offer)
  offersByProduct.set(productId, list)
}

/** A view's `Parameters` ("name=value", "[NAME]=value") as a map, brackets dropped from the names. */
const viewParameters = (view) =>
  new Map(
    (view.Parameters ?? [])
      .map((entry) => /^\s*\[?([^\]=]+?)\]?\s*=(.*)$/s.exec(entry))
      .filter(Boolean)
      .map(([, name, value]) => [name, value])
  )

/** Fills `{name}` slots from the parameters (repeatedly, as values name other parameters). */
const fillBraces = (text, parameters) => {
  let filled = text
  for (let pass = 0; pass < 4; pass++) {
    const next = filled.replaceAll(/\{([A-Za-z0-9_]+)\}/g, (slot, name) =>
      parameters.has(name) ? parameters.get(name) : slot
    )
    if (next === filled) break
    filled = next
  }
  return filled
}

/** The language key a `[term:<key>&...]` expression names, or the text itself when it is a key. */
const termKey = (expression) =>
  /\[term:([^\]&]+)/.exec(expression)?.[1] ??
  (expression.trim() in languages.en ? expression.trim() : undefined)

/** A parameter value as text in a locale: a `[term:...]` resolved, anything else as it is. */
const parameterText = (locale, value) => {
  const key = /^\s*\[term:([^\]&]+)\]\s*$/.exec(value)?.[1]
  return key === undefined
    ? value
    : (languages[locale][key] ?? languages.en[key])?.trim()
}

/** The product's title term and its parameters, from its direct key or its first titled view. */
function offerTitleSource(productId) {
  const product = realMoneyProducts[productId]
  if (product?.locaKey && product.locaKey in languages.en) {
    return { key: product.locaKey, parameters: new Map() }
  }
  const views = (offersByProduct.get(productId) ?? []).flatMap((offer) =>
    [productViews[offer.offerId] ?? []].flat().map((view) => ({ offer, view }))
  )
  const inShop = ({ view }) => !/^Home/.test(view.DisplayLocationId ?? "")
  for (const { offer, view } of views.filter(inShop)) {
    const header = productLayouts[view.ProductViewLayoutConfigId]?.HeaderTerm
    if (!header) continue
    const parameters = viewParameters(view)
    parameters.set("product_id", productId)
    parameters.set("offer_id", offer.offerId)
    const key = termKey(fillBraces(header, parameters))
    if (key && key in languages.en) return { key, parameters }
  }
  return undefined
}

const offerTitleSources = [
  ...new Set([...Object.keys(realMoneyProducts), ...offersByProduct.keys()]),
]
  .sort()
  .map((id) => [id, offerTitleSource(id)])
  .filter(([, source]) => source)

/** The title in a locale: style tags dropped, slots filled; undefined while a slot stays open. */
function offerTitle(locale, { key, parameters }) {
  const template = (languages[locale][key] || languages.en[key])
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replaceAll(/<\/?(?:style|i|b|color)\b[^>]*>/g, "")
  const resolved = new Map(
    [...parameters].map(([name, value]) => [
      name,
      parameterText(locale, fillBraces(value, parameters)),
    ])
  )
  const title = fillBraces(template, resolved)
    .replaceAll(
      /\{\[([A-Za-z0-9_]+)\]\}/g,
      (slot, name) => resolved.get(name) ?? slot
    )
    .replaceAll(/\s+/g, " ")
    .trim()
  return /[{}[\]]/.test(title) || title === "" ? undefined : title
}

// Every locale names the same products: those with an English title; another locale's open slot or
// missing term falls back to the English title.
const englishOfferTitles = offerTitleSources
  .map(([id, source]) => [id, source, offerTitle("en", source)])
  .filter(([, , title]) => title)
tables.offerTitles = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    Object.fromEntries(
      englishOfferTitles.map(([id, source, english]) => [
        id,
        offerTitle(locale, source) ?? english,
      ])
    ),
  ])
)

// ---- write -------------------------------------------------------------------------------------------

const prettierOptions = await resolveConfig(`${localesDir}/en/common.json`)
// Indented input so Prettier keeps objects expanded, matching what the pre-commit hook produces.
const writeJson = async (path, value) =>
  writeFileSync(
    path,
    await format(JSON.stringify(value, null, 2), {
      ...prettierOptions,
      filepath: path,
    })
  )

for (const [namespace, byLocale] of Object.entries(tables)) {
  for (const locale of LOCALES) {
    await writeJson(
      `${localesDir}/${locale}/${namespace}.json`,
      byLocale[locale]
    )
  }
  console.log(`${namespace}: ${Object.keys(byLocale.en).length}`)
}
