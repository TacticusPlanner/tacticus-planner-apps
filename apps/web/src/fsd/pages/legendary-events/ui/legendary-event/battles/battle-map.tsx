import { BoardMap } from "@/widgets/battle-preview"

/**
 * The battle's board: beside the waves on desktop, always shown and centred above them on mobile
 * (no Map disclosure: feedback Dec 9).
 */
export function BattleMap({
  mapId,
  spawnPointsSet,
  alt,
  isMobile,
}: {
  mapId: string
  spawnPointsSet: number
  alt: string
  isMobile: boolean
}) {
  return (
    <BoardMap
      alt={alt}
      boardId={mapId}
      collapsible={false}
      disclosureId="legendary-event-battle-map"
      isMobile={isMobile}
      spawnPointsSet={spawnPointsSet}
    />
  )
}
