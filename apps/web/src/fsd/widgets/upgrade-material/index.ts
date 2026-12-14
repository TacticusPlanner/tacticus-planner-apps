// An upgrade material's details pieces, shared by My game › Inventory's material details and the
// Library's Upgrades page: its recipe as a tree, where to farm it, and "Used by", the characters whose
// rank-ups use it (directly or inside a crafted upgrade), defaulting to the owned characters that
// still need it, and the energy to farm the parts of a crafted one. Copy lives in the `inventory` namespace (`upgrades.details.*`, `upgrades.usedBy.*`).
export { craftEnergy } from "./lib/craft-energy"
export { recipeTree } from "./lib/material-sources"
export { CraftEnergyLine } from "./ui/craft-energy-line"
export { FarmSpots } from "./ui/farm-spots"
export { MaterialTraits } from "./ui/material-traits"
export { RecipeList } from "./ui/recipe-list"
export { UpgradeUsedBySection } from "./ui/upgrade-used-by-section"
