import type { GameCatalogDatasetKey } from "./types"
import type { GameCatalogRecordByKey } from "./schemas"

// A persisted row: the validated dataset payload plus the storage-managed string id.
export type StorageModel<K extends GameCatalogDatasetKey> =
  GameCatalogRecordByKey[K] & {
    id: string
  }

// Named aliases for the datasets consumers most commonly read via `@workspace/game-catalog/queries`,
// so call sites can name the storage-model type instead of re-deriving it from `StorageModel<"...">`
// each time.
export type CharacterStorageModel = StorageModel<"characters">
export type MowStorageModel = StorageModel<"mows">
export type NpcStorageModel = StorageModel<"npcs">
export type MowUpgradeCostStorageModel = StorageModel<"mow-upgrade-costs">
export type CharacterAbilityCostStorageModel =
  StorageModel<"character-ability-costs">
export type AscensionCostStorageModel = StorageModel<"ascension-costs">
export type UnlockShardCostStorageModel = StorageModel<"unlock-shard-costs">
export type OnslaughtRewardStorageModel = StorageModel<"onslaught-rewards">
export type UpgradeStorageModel = StorageModel<"upgrades">
export type EquipmentStorageModel = StorageModel<"equipment">
export type CampaignBattleStorageModel = StorageModel<"campaign-battles">
export type CampaignDefinitionStorageModel =
  StorageModel<"campaign-definitions">
export type EventDefinitionStorageModel = StorageModel<"event-definitions">
export type EventsCalendarStorageModel = StorageModel<"events-calendar">
export type ShopStorageModel = StorageModel<"shops">
export type EventShopStorageModel = StorageModel<"event-shops">
export type RaidBossesStorageModel = StorageModel<"raid-bosses">
export type GuildRaidMetaStorageModel = StorageModel<"guild-raid-meta">
export type MythicQuestsStorageModel = StorageModel<"mythic-quests">
// Legendary Event datasets. Named by the glossary ("Legendary Event"), while the storage keys keep
// their V1 name (`lres`) until the pending API rename to `legendary-events` lands.
export type LegendaryEventStorageModel = StorageModel<"lres">
export type LegendaryEventBattleStorageModel = StorageModel<"lre-battles">
export type HordeModeTiersStorageModel = StorageModel<"horde-mode-tiers">
export type NpcTiersStorageModel = StorageModel<"npc-tiers">
export type UnitPowerStorageModel = StorageModel<"unit-power">
export type QuestEventStorageModel = StorageModel<"quest-events">
export type QuestCrateStorageModel = StorageModel<"quest-crates">
export type FactionStorageModel = StorageModel<"factions">
export type DamageTypeStorageModel = StorageModel<"damage-types">
export type GlobalValuesStorageModel = StorageModel<"global-values">
export type ProgressionRulesStorageModel = StorageModel<"progression-rules">
export type HreStorageModel = StorageModel<"hre">
export type IncursionStorageModel = StorageModel<"incursions">
export type NpcEncounterStorageModel = StorageModel<"npc-encounters">
export type GuildWarSeasonStorageModel = StorageModel<"guild-war">
export type SurvivalEventStorageModel = StorageModel<"survival-events">
export type BattleBoardStorageModel = StorageModel<"battle-boards">
export type OfferStorageModel = StorageModel<"offers">
