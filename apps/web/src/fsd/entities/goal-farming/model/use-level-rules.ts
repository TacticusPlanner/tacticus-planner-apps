import { readyData } from "@/shared/lib"
import { useCatalogDataset } from "@/shared/local-data"

import { toLevelRules } from "../lib/level-rules"
import type { LevelRules } from "../lib/level-rules"

/** The game's XP and rank-up level rules; undefined until `progression-rules` has loaded. */
export const useLevelRules = (): LevelRules | undefined =>
  readyData(useLevelRulesRead())

/** The same with its read state, for a calculation that can't run without the rules. */
export const useLevelRulesRead = () =>
  useCatalogDataset("progression-rules", toLevelRules)
