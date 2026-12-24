import { z } from "zod"

// Hand-written schemas for the live Guild War entry of `liveEvents.liveEvents[]` (name `guildWar`,
// module `guildWarEvent`). Every object is loose, and the game leaves out fields whose value is 0
// (a dead unit has no `remainingHp`), so numbers it can drop are optional.

const count = z.number().int().min(0)

const unitInfoSchema = z.looseObject({
  id: z.string().min(1),
  rank: count.optional(),
  progressionIndex: count.optional(),
})

const defendingUnitSchema = z.looseObject({
  unitInfo: unitInfoSchema,
  maxHp: count.optional(),
  remainingHp: count.optional(),
  power: count.optional(),
})

const slotSchema = z.looseObject({
  defendingUnits: z.array(defendingUnitSchema),
  defendingMachineOfWar: z
    .looseObject({ unitInfo: unitInfoSchema, power: count.optional() })
    .optional(),
  attemptNumber: count.optional(),
  unitsLost: count.optional(),
  defeatedByUserId: z.string().optional(),
  activeEncounter: z.unknown().optional(),
})

const zonePartSchema = z.looseObject({
  occupiedByUserId: z.string().optional(),
  warZoneSlots: z.array(slotSchema),
})

/** A front-line zone; a hidden enemy zone has only `zoneId`. */
const warZoneSchema = z.looseObject({
  zoneId: z.string().min(1),
  warZoneType: z.string().min(1).optional(),
  revealed: z.boolean().optional(),
  zonePart1: zonePartSchema.optional(),
  zonePart2: zonePartSchema.optional(),
  activeZoneBuffs: z
    .array(
      z.looseObject({
        buffId: z.string().min(1),
        sourceWarZoneId: z.string().optional(),
      })
    )
    .optional(),
})

const teamSchema = z.looseObject({
  guildWarGuildData: z.looseObject({
    members: z.array(
      z.looseObject({ userId: z.string(), displayName: z.string() })
    ),
  }),
  defendingFrontLine: z.looseObject({
    warZones: z.array(z.array(warZoneSchema)),
  }),
  currentScore: count.optional(),
  totalAttemptsLeft: count.optional(),
  totalMaxAttempts: count.optional(),
})

const logUnitSchema = z.looseObject({
  unitId: z.string().min(1),
  progressionIndex: count.optional(),
  rank: count.optional(),
  /** Absent when the unit was already dead before the battle. */
  remainingHPBefore: count.optional(),
  /** Absent when the unit died. */
  remainingHPAfter: count.optional(),
  startHPAfter: count.optional(),
})

/** The activity log entry of a finished battle, the only kind read. */
export const BATTLE_FINISHED = "battleFinished"

const activityLogSchema = z.looseObject({
  type: z.string(),
  teamIndex: count.optional(),
  zone: z.looseObject({ id: z.string() }),
  attacker: z.looseObject({
    userId: z.string(),
    units: z.array(logUnitSchema),
    machineOfWar: logUnitSchema.optional(),
  }),
  defender: z.looseObject({
    userId: z.string().optional(),
    units: z.array(logUnitSchema),
  }),
  createdOn: count,
})

export const guildWarModuleSchema = z.looseObject({
  type: z.literal("guildWarEvent"),
  battlefieldLevel: count.optional(),
  personalState: z.looseObject({
    teamIndex: z.number().int().min(1).max(2),
    attemptsLeft: count.optional(),
    exhaustedUnits: z.array(z.string()).optional(),
  }),
  team1: teamSchema,
  team2: teamSchema,
  // Entry by entry: only finished battles are read, so an entry of another kind (or one this
  // schema no longer fits) is dropped instead of making the whole war unreadable.
  activityLogs: z
    .array(z.unknown())
    .transform((entries) =>
      entries.flatMap((entry) => {
        const parsed = activityLogSchema.safeParse(entry)
        return parsed.success && parsed.data.type === BATTLE_FINISHED
          ? [parsed.data]
          : []
      })
    )
    .optional(),
  config: z.looseObject({
    maxAttempts: count.optional(),
    zoneTypeConfigs: z.record(
      z.string(),
      z.looseObject({
        boardId: z.string().min(1),
        spawnPointsSet: count.optional(),
      })
    ),
  }),
})

export const guildWarEventSchema = z.looseObject({
  liveEventId: z.string().min(1),
  startsOn: count,
  endsOn: count,
  modules: z.array(
    z.looseObject({ module: z.looseObject({ type: z.string() }) })
  ),
})

export type GuildWarModule = z.infer<typeof guildWarModuleSchema>
export type GuildWarTeam = GuildWarModule["team1"]
export type GuildWarZoneRaw = z.infer<typeof warZoneSchema>
export type GuildWarSlotRaw = z.infer<typeof slotSchema>
export type GuildWarLogRaw = z.infer<typeof activityLogSchema>
export type GuildWarLogUnitRaw = z.infer<typeof logUnitSchema>
