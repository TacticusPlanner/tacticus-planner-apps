import { z } from "zod"

const countSchema = z.number().int().nonnegative()

// A spawn point: `team` is the game's TeamWithPlayerIndex (0 is the player's team; 1 and up the other sides).
const battleBoardSpawnSchema = z.looseObject({
  team: countSchema,
  column: countSchema,
  row: countSchema,
})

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
})
