import { z } from "zod"

// Hand-written schemas for the parts of the game's user_progression.json that version 1 reads. Every
// object is loose: the game adds fields often, and only a change to a field read here counts as a
// format change.

const starsSchema = z.number().int().min(0).max(3)

const campaignLevelSchema = z.looseObject({
  stars: starsSchema.optional(),
  lightningVictory: z.boolean().optional(),
})

/** `campaigns.data.<type>.<groupId>.campaignLevels[battleIndex]`. */
export const campaignsSchema = z.looseObject({
  data: z.record(
    z.string(),
    z.record(
      z.string(),
      z.looseObject({ campaignLevels: z.array(campaignLevelSchema) })
    )
  ),
})

/** `onslaught.data.<alliance>.battlesWonProgress.<linear tier 1-21>`. */
export const onslaughtSchema = z.looseObject({
  data: z.record(
    z.string(),
    z.looseObject({
      battlesWonProgress: z.record(
        z.string().regex(/^\d+$/),
        z.looseObject({ unlocked: z.boolean().optional() })
      ),
    })
  ),
})

const mowEventProgressSchema = z.looseObject({
  unitId: z.string().min(1),
  tiers: z.array(
    z.looseObject({
      /** Absent on the first tier. */
      tier: z.number().int().min(0).optional(),
      /** Keyed by the tier's run-map node index; `{}` is a visited node with no stars. */
      levelsV2: z
        .record(
          z.string().regex(/^\d+$/),
          z.looseObject({ stars: starsSchema.optional() })
        )
        .optional(),
    })
  ),
})

export const mowEventComponentSchema = z.looseObject({
  type: z.literal("MowEvent"),
  eventProgress: z.array(mowEventProgressSchema),
})

/** `liveEvents.liveEvents[].components[]`; only `MowEvent` components are read. */
export const liveEventsSchema = z.looseObject({
  liveEvents: z.array(
    z.looseObject({
      components: z.array(z.looseObject({ type: z.string() })).optional(),
    })
  ),
})

export const playerSchema = z.looseObject({ name: z.string() })
