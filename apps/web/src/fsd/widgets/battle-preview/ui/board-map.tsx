import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronRightIcon, ImageOffIcon } from "lucide-react"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { BattleBoard } from "@/shared/battle-board"

import { useBattleBoard } from "../model/use-battle-board"

/**
 * A battle's board (`boardId`, and its 0-based `spawnPointsSet`) drawn as the game shows it: the
 * art cropped to the grid with the player's and the enemy's deployment hexes, the grid alone when
 * no art ships (or it fails to load), the plain art when there is no grid, and "Map not available"
 * with neither. `className` sizes it (default: full width up to 18.5rem).
 */
export function BattleBoardPicture({
  boardId,
  spawnPointsSet = 0,
  alt,
  className = "w-full max-w-74",
}: {
  boardId: string
  spawnPointsSet?: number
  alt: string
  className?: string
}) {
  // The board's copy loads alongside a page's own without suspending it.
  const { t, ready } = useTranslation("battleBoard", { useSuspense: false })
  const { src, grid } = useBattleBoard(boardId, spawnPointsSet)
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
  return (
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
        src={art}
      />
    </div>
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
  open,
  onOpenChange,
  disclosureId,
  toggleLabel,
}: {
  boardId: string
  spawnPointsSet?: number
  alt: string
  isMobile: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  disclosureId: string
  toggleLabel?: string
}) {
  const { t, ready } = useTranslation("battleBoard", { useSuspense: false })
  const picture = (
    <BattleBoardPicture
      alt={alt}
      boardId={boardId}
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
  return (
    <div className="flex flex-col gap-2" data-testid="battle-map">
      {/* A disclosure row like the team cards' Details, not a boxed field with a chevron that
          reads as a select (LE audit 3, D4). */}
      <Pressable
        aria-controls={disclosureId}
        aria-expanded={open}
        className="flex min-h-11 w-fit items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground"
        data-testid="battle-map-toggle"
        onClick={() => onOpenChange(!open)}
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
