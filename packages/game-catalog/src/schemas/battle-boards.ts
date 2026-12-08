import { z } from "zod"

const countSchema = z.number().int().nonnegative()

// A spawn point: `team` is the game's TeamWithPlayerIndex (0 is the player's team; 1 and up the other
// sides). `wave` marks a wave spawn point, where the game spawns enemies during the battle (Legendary
// Events, Onslaught) instead of placing one there at the start; `secondary` a spare Space Hulk point
// the game does not fill at the start (both absent before the API served them: false).
const battleBoardSpawnSchema = z.looseObject({
  team: countSchema,
  column: countSchema,
  row: countSchema,
  wave: z.boolean().optional().default(false),
  secondary: z.boolean().optional().default(false),
})

const battleBoardHexSchema = z.looseObject({
  column: countSchema,
  row: countSchema,
})

// A guild raid boss platform: the `size` hexes (`hexes`) the boss stands on, `initial` when the boss
// can start the battle there (a board with several lets it start on any of them).
const battleBoardBossPlatformSchema = z.looseObject({
  size: z.number().int().positive(),
  hexes: z.array(battleBoardHexSchema),
  initial: z.boolean(),
})

// A Space Hulk door: its hex, closing off the next sector, and the trigger hexes that open it.
const battleBoardDoorSchema = z.looseObject({
  column: countSchema,
  row: countSchema,
  triggers: z.array(battleBoardHexSchema),
})

// A battle's enemies as the game lines them up: one list per enemy team in game order, each enemy
// an NPC at a 1-based `ladderIndex`, null for an empty slot or a power-up. Enemy N of the K-th list
// starts on the N-th non-wave spawn point of the K-th enemy team of the battle's spawn set; enemies
// past the last spawn point arrive later. Absent before the API served it.
export const battleEnemyLineupSchema = z
  .array(
    z.array(
      z
        .looseObject({ id: z.string(), ladderIndex: z.number().int() })
        .nullable()
    )
  )
  .nullish()

// A board a served battle uses (`battle-boards` dataset): the logical grid (`columns` x `rows`, row 0
// on the player's side) placed on the game's visual board (`visualColumns` x `visualRows`, the art's
// grid) at `visualFirstColumn`/`visualFirstRow`, each hex's terrain, elevation and blocked flag, and
// every spawn point set in game order (a battle names one by its 0-based `spawnPointsSet`).
export const battleBoardSchema = z.looseObject({
  id: z.string(),
  columns: z.number().int().positive(),
  rows: z.number().int().positive(),
  visualColumns: z.number().int().positive(),
  visualRows: z.number().int().positive(),
  visualFirstColumn: countSchema,
  visualFirstRow: countSchema,
  tiles: z.array(
    z.looseObject({
      column: countSchema,
      row: countSchema,
      terrain: z.string(),
      elevation: z.number().int(),
      blocked: z.boolean(),
    })
  ),
  spawnPointSets: z.array(z.array(battleBoardSpawnSchema)),
  // Guild raid boss platforms in game order (absent before the API served them, empty on most boards).
  bossPlatforms: z.array(battleBoardBossPlatformSchema).nullish(),
  // Space Hulk doors in game order (absent before the API served them, empty on most boards).
  doors: z.array(battleBoardDoorSchema).nullish(),
})
