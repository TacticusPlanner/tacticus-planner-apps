import type enCommon from "../../../../../public/locales/en/common.json"
import type enLanding from "../../../../../public/locales/en/landing.json"
import type enPrivacy from "../../../../../public/locales/en/privacy.json"
import type enTerms from "../../../../../public/locales/en/terms.json"
import type enProgression from "../../../../../public/locales/en/progression.json"
import type enCampaigns from "../../../../../public/locales/en/campaigns.json"
import type enEquipment from "../../../../../public/locales/en/equipment.json"
import type enDailies from "../../../../../public/locales/en/dailies.json"
import type enEvents from "../../../../../public/locales/en/events.json"
import type enLibrary from "../../../../../public/locales/en/library.json"
import type enShops from "../../../../../public/locales/en/shops.json"
import type enTeamRecs from "../../../../../public/locales/en/teamRecs.json"
import type enLegendaryEvents from "../../../../../public/locales/en/legendaryEvents.json"
import type enHre from "../../../../../public/locales/en/hre.json"
import type enQuest from "../../../../../public/locales/en/quest.json"
import type enIncursions from "../../../../../public/locales/en/incursions.json"
import type enEventShops from "../../../../../public/locales/en/eventShops.json"
import type enTeams from "../../../../../public/locales/en/teams.json"
import type enGuildWar from "../../../../../public/locales/en/guildWar.json"
import type enSurvival from "../../../../../public/locales/en/survival.json"
import type enGameUi from "../../../../../public/locales/en/gameUi.json"
import type enInventory from "../../../../../public/locales/en/inventory.json"
import type enMyItems from "../../../../../public/locales/en/myItems.json"
import type enBattleBoard from "../../../../../public/locales/en/battleBoard.json"
import type enGuildPerformance from "../../../../../public/locales/en/guildPerformance.json"

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common"
    resources: {
      common: typeof enCommon
      landing: typeof enLanding
      privacy: typeof enPrivacy
      terms: typeof enTerms
      // Nested static namespaces (progression: stars/ranks/rarities; campaigns: names/difficulties/codes).
      progression: typeof enProgression
      campaigns: typeof enCampaigns
      equipment: typeof enEquipment
      dailies: typeof enDailies
      events: typeof enEvents
      library: typeof enLibrary
      shops: typeof enShops
      teamRecs: typeof enTeamRecs
      legendaryEvents: typeof enLegendaryEvents
      hre: typeof enHre
      quest: typeof enQuest
      incursions: typeof enIncursions
      eventShops: typeof enEventShops
      teams: typeof enTeams
      guildWar: typeof enGuildWar
      survival: typeof enSurvival
      inventory: typeof enInventory
      myItems: typeof enMyItems
      // A battle board's own copy: its legend, hex labels and hex details.
      battleBoard: typeof enBattleBoard
      // The game's own names for the screens and tabs a page mirrors, generated from the datamine
      // (`generate-game-names-i18n.mjs`); preloaded for the navigation.
      gameUi: typeof enGameUi
      guildPerformance: typeof enGuildPerformance
      // Dynamic game-data namespaces (character/upgrade/faction/trait/etc ids as keys).
      characters: Record<string, string>
      mows: Record<string, string>
      // Character/MoW id -> the game's other names for it (short and full, English too), which unit
      // searches match besides the displayed name; read via `useUnitSearchNames`.
      unitSearchNames: Record<string, string[]>
      upgrades: Record<string, string>
      // Specific equipment/relic piece names (I_*/R_* ids as keys); slot labels stay in `equipment`.
      equipmentItems: Record<string, string>
      factions: Record<string, string>
      traits: Record<string, string>
      damageTypes: Record<string, string>
      // Guild War game names, generated from the datamine: zone kind (`visualId`), zone tier and buff
      // ids as keys.
      guildWarZones: Record<string, string>
      guildWarTiers: Record<string, string>
      guildWarBuffs: Record<string, string>
      // The game's description of each buff, its `{[variable]}` slots filled by the page.
      guildWarBuffDescriptions: Record<string, string>
      // Battle board terrain, generated from the datamine: tile id (`DryBush`, `Swamp`…, and
      // `HighGround`) -> the game's name, and -> the game's description where it has one.
      terrain: Record<string, string>
      terrainDescriptions: Record<string, string>
      // NPC variation ids -> localized unit name (ported from V1 npc_names; see the npc-library change).
      npcs: Record<string, string>
      abilities: Record<string, string>
      // Structured trait rules text, read via `i18n.getResource` — see `shared/ability-text`
      // use-ability-text. Ability rules text is one namespace per ability (`npcAbilityText/<id>`,
      // with `npcAbilityTextGaps` listing the ids without one), loaded by `useRulesText`, which
      // names them as plain strings, so they are not listed here.
      npcTraitText: Record<string, unknown>
      // The game's descriptions of the terms rules text highlights, keyed by style name or link target,
      // generated from the datamine; read via `useGameKeywords` in `shared/ability-text`.
      gameKeywords: Record<string, unknown>
      // Mythic quest task templates (loca key -> template), generated from the datamine; read via
      // `i18n.getResource` — see the library character unit page.
      mythicQuestTasks: Record<string, string>
      // HRE mission task hints (loca key -> the game's hint, objective sentence dropped), generated from
      // the datamine; read via `i18n.getResource` — see the HRE tab's objective guidance.
      hreTaskHints: Record<string, string>
      // Paid offer (real-money product) id -> the title the game's shop shows for it, generated from the
      // datamine; read via `i18n.getResource` — see Library › Offers' names. Offers the game gives no
      // title are absent.
      offerTitles: Record<string, string>
      // Seasonal event mission game text, generated from the datamine: task templates by task name,
      // chain name templates by chain key, game-mode names; read via `i18n.getResource` — see the
      // event shop's Missions. `events` names a seasonal event by its event key (`November2026`), for
      // an event shop the calendar has not dated yet.
      eventMissions: {
        tasks: Record<string, string>
        chains: Record<string, string>
        gameModes: Record<string, string>
        events: Record<string, string>
      }
      // Raid-boss game-data namespaces (unitSet / ability / trait ids as keys), in every locale except
      // `raidBosses`, whose names are derived from the ids and so English-only (other locales fall back).
      raidBosses: Record<string, string>
      raidBossAbilities: Record<string, string>
      raidBossTraits: Record<string, string>
      // Structured trait rules text, keyed by trait id. Read via `i18n.getResource`, not `t()` — see
      // `entities/raid-boss` use-raid-boss-text (ability rules text is one `raidBossAbilityText/<id>`
      // namespace per ability, named as a plain string there).
      raidBossTraitText: Record<string, unknown>
      // Horde-mode strategy text (character id -> strengths / howToUse / relicAdvice), curated
      // content for the Tier List. Read via `i18n.getResource` — see `entities/legendary-event`
      // use-horde-strategy-text.
      hordeStrategy: Record<string, unknown>
      // Why an enemy NPC is dangerous in horde modes (npc id -> threat / counter), curated content for
      // the Tier List's Enemies view. English only for now (other locales fall back to it). Read via
      // `i18n.getResource` — see pages/legendary-events use-npc-threat-text.
      npcThreats: Record<string, unknown>
    }
  }
}
