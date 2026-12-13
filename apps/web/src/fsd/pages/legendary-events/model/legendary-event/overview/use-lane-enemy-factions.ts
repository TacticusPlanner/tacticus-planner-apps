import { useMemo } from "react"

import {
  laneEnemyFactions,
  useLegendaryEventBattles,
} from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventLaneId,
} from "@/entities/legendary-event"
import { useNpcsById } from "@/entities/npc"

/**
 * Each lane's enemy factions, most enemies first, from the event's catalog battles and the `npcs`
 * dataset. Undefined until both reads are in (or when either fails), so the board shows no enemy
 * chip rather than a wrong one.
 */
export function useLaneEnemyFactions(
  event: Pick<LegendaryEvent, "id" | LegendaryEventLaneId>
): Record<LegendaryEventLaneId, readonly string[]> | undefined {
  const battlesRead = useLegendaryEventBattles(event.id)
  const npcsRead = useNpcsById()
  const battles = battlesRead.status === "ready" ? battlesRead.data : undefined
  const npcsById = npcsRead.status === "ready" ? npcsRead.data : undefined
  return useMemo(() => {
    if (!battles || !npcsById) return undefined
    const lane = (laneId: LegendaryEventLaneId) =>
      laneEnemyFactions(event[laneId], battles, npcsById)
    return {
      alpha: lane("alpha"),
      beta: lane("beta"),
      gamma: lane("gamma"),
    }
  }, [event, battles, npcsById])
}
