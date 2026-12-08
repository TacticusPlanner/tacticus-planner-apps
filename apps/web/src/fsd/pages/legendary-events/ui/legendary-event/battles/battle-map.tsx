import { BoardMap } from "@/widgets/battle-preview"

/**
 * The battle's board: shown beside the waves on desktop, in a "Map" disclosure on mobile whose open
 * state the section keeps across battles (spec: collapsed by default, stays open on battle change).
 */
export function BattleMap({
  mapId,
  spawnPointsSet,
  alt,
  isMobile,
  open,
  onOpenChange,
}: {
  mapId: string
  spawnPointsSet: number
  alt: string
  isMobile: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <BoardMap
      alt={alt}
      boardId={mapId}
      disclosureId="legendary-event-battle-map"
      isMobile={isMobile}
      onOpenChange={onOpenChange}
      open={open}
      spawnPointsSet={spawnPointsSet}
    />
  )
}
