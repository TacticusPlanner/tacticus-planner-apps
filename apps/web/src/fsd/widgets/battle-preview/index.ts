// The battle preview pieces shared by the Legendary Event Battles section, the Quest Event battle
// detail, Incursion battles, guild raid encounters and campaign battles: the battle board (copy in
// `battleBoard`) with its mobile disclosure, the enemy tiles with their level and detail
// (popover on desktop, bottom sheet on mobile), and the enemy list. Copy stays in the
// `legendaryEvents` namespace (`battles.*`), where it was written. The campaign battle dialog a
// planned raid location (Today, Home) or a Library campaign battle opens reuses the enemy list; its own copy is in `dailies`.
export {
  buildEnemyTile,
  type EnemyNpcs,
  type EnemyTileViewModel,
} from "./model/enemy-tile"
export { BattleBoardPicture, BoardMap, type BoardBoss } from "./ui/board-map"
export { useCampaignBattleDialog } from "./model/campaign-battle-dialog-store"
export {
  CampaignBattleDialog,
  type CampaignBattleNavigation,
  CampaignBattleDialogHost,
} from "./ui/campaign-battle-dialog"
export { EnemyList } from "./ui/enemy-list"
