// How many farming days an upgrade chain (Unlock, Ascension, Rank) takes from the synced account, on
// its own or with others farmed first, and the goals it creates. Shared by the Legendary Event plan wizard and the Quest prep
// list.
export {
  upgradeChainGoalSpecs,
  type ChainFarming,
  type ScarcestResource,
  type UpgradeChainRequest,
} from "./model/farming-days"
export { type ChainShardSources } from "./model/shard-sources"
export { useUpgradeFarmingDays } from "./model/use-upgrade-farming-days"
