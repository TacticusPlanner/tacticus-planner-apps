import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronRightIcon, ImageOffIcon } from "lucide-react"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import {
  BATTLE_BOARD_NAMESPACES,
  BattleBoard,
  BattleBoardHexOverlay,
  BattleBoardLegend,
} from "@/shared/battle-board"
import type { BattleBoardGrid, PickedHex } from "@/shared/battle-board"

import type { EnemyLineup } from "../model/enemy-placement"
import {
  enemyOnHex,
  useBoardUnits,
  useEnemyNpcs,
} from "../model/use-board-enemies"
import { useBattleBoard } from "../model/use-battle-board"
import { EnemyDetail } from "./enemy-detail"

/**
 * Under a board: its legend, when they apply where the boss starts and who arrives later, and that
 * a hex can be picked.
 */
function BoardNotes({
  grid,
  bossSpots,
  later,
  className,
}: {
  grid: BattleBoardGrid
  bossSpots: number
  later: number
  className: string
}) {
  const { t } = useTranslation("battleBoard")
  return (
    <div
      className={cn("mt-2 flex flex-col gap-1", className)}
      data-testid="battle-map-notes"
    >
      <BattleBoardLegend board={grid} />
      {bossSpots > 1 ? (
        <p className="text-xs text-muted-foreground">{t("bossStarts")}</p>
      ) : null}
      {later > 0 ? (
        <p
          className="text-xs text-muted-foreground"
          data-testid="battle-map-later"
        >
          {t("enemiesLater", { count: later })}
        </p>
      ) : null}
      <p className="text-xs text-muted-foreground">{t("pickHex")}</p>
    </div>
  )
}

/** The boss of a guild raid encounter, drawn on every platform it can start on. */
export interface BoardBoss {
  name: string
  src: string | undefined
}

/**
 * A battle's board (`boardId`, and its 0-based `spawnPointsSet`) drawn as the game shows it: the
 * art cropped to the grid with the player's and the enemy's deployment hexes, the grid alone when
 * no art ships (or it fails to load), the plain art when there is no grid, and "Map not available"
 * with neither. With the battle's served `enemyLineup`, each enemy's portrait stands on its starting
 * hex (a second enemy faction's in purple); enemies that arrive later are counted under the board.
 * Any hex can be picked: its terrain shows first, then the enemy standing on it. With `boss` (a guild raid encounter), the boss stands on every
 * platform it can start on. A legend names the marked hexes. `className` sizes it (default: full
 * width up to 18.5rem).
 */
export function BattleBoardPicture({
  boardId,
  spawnPointsSet = 0,
  alt,
  className = "w-full max-w-74",
  enemyLineup,
  boss,
  isMobile: isMobileProp,
}: {
  boardId: string
  spawnPointsSet?: number
  alt: string
  className?: string
  enemyLineup?: EnemyLineup | null
  boss?: BoardBoss
  isMobile?: boolean
}) {
  // The board's copy (and its hexes' terrain) loads alongside a page's own without suspending it:
  // hexes can be picked once it has.
  const { t, ready } = useTranslation([...BATTLE_BOARD_NAMESPACES], {
    useSuspense: false,
  })
  const detectedMobile = useIsMobile()
  const isMobile = isMobileProp ?? detectedMobile
  const { npcs, fliesIn } = useEnemyNpcs()
  const { src, grid, placement } = useBattleBoard(boardId, spawnPointsSet, {
    lineup: enemyLineup,
    fliesIn,
    bossPlatforms: boss !== undefined,
  })
  const { units, tiles } = useBoardUnits(grid, placement, npcs, boss)
  const [picked, setPicked] = useState<PickedHex | null>(null)
  const enemy = picked ? enemyOnHex(units, tiles, picked.cell) : undefined
  // Track which art failed so the next battle's board is tried again.
  const [erroredSrc, setErroredSrc] = useState<string | null>(null)
  const art = src === erroredSrc ? undefined : src
  if (art === undefined && grid === undefined) {
    return (
      <div
        className={cn(
          "flex aspect-296/408 flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-sm text-muted-foreground",
          className
        )}
        data-map={boardId}
        data-testid="battle-map-unavailable"
      >
        <ImageOffIcon aria-hidden className="size-icon-md" />
        {ready ? t("unavailable") : null}
      </div>
    )
  }
  const later = placement?.later.length ?? 0
  const bossSpots = boss ? (grid?.bossPlatforms?.length ?? 0) : 0
  return (
    <>
      <div
        className={cn("overflow-hidden rounded-xl border", className)}
        data-map={boardId}
        data-testid="battle-map-image"
      >
        <BattleBoard
          alt={alt}
          board={grid}
          className="block h-auto w-full"
          fit="contain"
          lazy
          onArtError={() => setErroredSrc(src ?? null)}
          onSelect={
            ready ? (cell, element) => setPicked({ cell, element }) : undefined
          }
          selected={picked?.cell ?? null}
          src={art}
          units={units}
        />
      </div>
      {grid && ready ? (
        <BoardNotes
          bossSpots={bossSpots}
          className={className}
          grid={grid}
          later={later}
        />
      ) : null}
      <BattleBoardHexOverlay
        board={ready ? grid : undefined}
        isMobile={isMobile}
        onClose={() => setPicked(null)}
        picked={picked}
        unit={enemy ? <EnemyDetail tile={enemy} /> : undefined}
      />
    </>
  )
}

/**
 * A battle's board (`boardId`, and its 0-based `spawnPointsSet`, 0 when the battle's dataset serves
 * none): shown beside the enemies on desktop, in a disclosure on mobile whose open state the caller
 * keeps across battles (collapsed by default, stays open on battle change). `toggleLabel` defaults
 * to "Map".
 */
export function BoardMap({
  boardId,
  spawnPointsSet = 0,
  alt,
  isMobile,
  open = true,
  onOpenChange,
  collapsible = true,
  disclosureId,
  toggleLabel,
  enemyLineup,
  boss,
}: {
  boardId: string
  spawnPointsSet?: number
  alt: string
  enemyLineup?: EnemyLineup | null
  boss?: BoardBoss
  isMobile: boolean
  /** The mobile "Map" disclosure's state; unused when not `collapsible`. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** False shows the board on mobile at once, centred, with no "Map" disclosure. */
  collapsible?: boolean
  disclosureId: string
  toggleLabel?: string
}) {
  const { t, ready } = useTranslation("battleBoard", { useSuspense: false })
  const picture = (
    <BattleBoardPicture
      alt={alt}
      boardId={boardId}
      boss={boss}
      enemyLineup={enemyLineup}
      isMobile={isMobile}
      spawnPointsSet={spawnPointsSet}
    />
  )
  if (!isMobile) {
    return (
      <div className="w-full md:w-74 md:shrink-0" data-testid="battle-map">
        {picture}
      </div>
    )
  }
  if (!collapsible) {
    return (
      <div className="flex justify-center" data-testid="battle-map">
        <div className="w-full max-w-74">{picture}</div>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2" data-testid="battle-map">
      {/* A disclosure row like the team cards' Details, not a boxed field with a chevron that
          reads as a select (LE audit 3, D4). */}
      <Pressable
        aria-controls={disclosureId}
        aria-expanded={open}
        className="flex min-h-11 w-fit items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground"
        data-testid="battle-map-toggle"
        onClick={() => onOpenChange?.(!open)}
      >
        <ChevronRightIcon
          aria-hidden
          className={cn(
            "size-icon-sm transition-transform",
            open && "rotate-90"
          )}
        />
        {toggleLabel ?? (ready ? t("toggle") : null)}
      </Pressable>
      <div hidden={!open} id={disclosureId}>
        {open ? picture : null}
      </div>
    </div>
  )
}
