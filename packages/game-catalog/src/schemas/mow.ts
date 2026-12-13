import { z } from "zod"
import { Alliance } from "@workspace/game-domain"
import {
  factionIdSchema,
  unitIdSchema,
  upgradeIdSchema,
} from "@workspace/game-domain/schemas"

import {
  amountByRaritySchema,
  unitAbilitiesSchema,
  unitSummonsSchema,
} from "./shared"

const mowAbilitySchema = z.looseObject({
  name: z.string(),
  recipes: z.array(z.array(upgradeIdSchema)),
})

export const mowSchema = z.looseObject({
  id: unitIdSchema,
  name: z.string(),
  unitKind: z.string(),
  faction: factionIdSchema,
  alliance: z.enum(Alliance),
  primaryAbility: mowAbilitySchema,
  secondaryAbility: mowAbilitySchema,
  summons: unitSummonsSchema,
  // The primary then secondary abilities with their curated roles, target and attack.
  abilities: unitAbilitiesSchema,
  // The MoW's mythic ability, unlocked at Mythic and levelled by blue stars (not by upgrade materials, so
  // no recipes). Omitted by a server that predates it.
  mythicAbility: z.looseObject({ name: z.string() }).optional(),
})

export const mowUpgradeCostSchema = z.looseObject({
  // The ability level this rung raises a MoW to (the ladder starts at level 2).
  level: z.number(),
  gold: z.number(),
  salvage: z.number(),
  badges: amountByRaritySchema,
  forgeBadges: amountByRaritySchema.nullable(),
  components: z.number(),
  // True on a rung the catalog predicts (levels 61-65, past the game's ladder); absent on real rungs.
  predicted: z.boolean().optional(),
})
