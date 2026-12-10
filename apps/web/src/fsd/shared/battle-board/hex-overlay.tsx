import { useMemo, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTitle,
} from "@workspace/ui/components/popover"
import { Separator } from "@workspace/ui/components/separator"

import { DetailsSheet } from "../ui"

import type { BattleBoardGrid, BoardCell } from "./board-geometry"
import { BattleBoardHexDetails } from "./hex-details"
import { HexHighGroundBadge, HexTerrainBadge } from "./hex-terrain-badge"
import { useHexTerrainName } from "./hex-terrain-name"

/** A hex picked on a `BattleBoard`: its cell and its button (where focus returns once it closes). */
export interface PickedHex {
  cell: BoardCell
  element: SVGElement
}

// A popover is w-80 (20rem) plus its offset: beside the board when that fits on the screen.
const POPOVER_ROOM = 352

/**
 * Where a picked hex's popover is anchored: just right of the board, level with the hex, so the
 * details never cover the map; on the hex itself when the board leaves no room on its right (a
 * board as wide as its dialog).
 */
function hexAnchor(element: SVGElement) {
  return {
    getBoundingClientRect: () => {
      const hex = element.getBoundingClientRect()
      const board = (element.ownerSVGElement ?? element).getBoundingClientRect()
      return globalThis.innerWidth - board.right >= POPOVER_ROOM
        ? new DOMRect(board.right, hex.top, 0, hex.height)
        : hex
    },
  }
}

/**
 * The details of a hex picked on `board`, the same in every place a board is shown: a popover
 * beside the board on desktop, a content-height details sheet on mobile, titled with the hex's
 * terrain between its badge and (on a raised hex) the High Ground badge, like the game's hex info. The terrain comes first (`BattleBoardHexDetails`), then `unit` (the details of who
 * stands on the hex, if anyone). Closing it returns focus to the hex.
 */
export function BattleBoardHexOverlay({
  board,
  picked,
  isMobile,
  onClose,
  unit,
  slotNumbers = false,
}: {
  board: BattleBoardGrid | undefined
  picked: PickedHex | null
  isMobile: boolean
  onClose: () => void
  unit?: ReactNode
  slotNumbers?: boolean
}) {
  const { t } = useTranslation("battleBoard")
  const terrainName = useHexTerrainName()
  // The last picked hex: the popover's anchor while it closes, and where focus returns.
  const [element, setElement] = useState<SVGElement | null>(null)
  if (picked && picked.element !== element) setElement(picked.element)
  const anchor = useMemo(
    () => ({ current: element ? hexAnchor(element) : null }),
    [element]
  )
  if (!board) return null
  const open = picked !== null
  const title = picked ? terrainName(board, picked.cell) : ""
  const heading = picked ? (
    <span
      className="flex items-center gap-3"
      data-testid="battle-board-hex-title"
    >
      <HexTerrainBadge board={board} cell={picked.cell} />
      <span className="min-w-0">{title}</span>
      <HexHighGroundBadge board={board} cell={picked.cell} />
    </span>
  ) : null
  const onOpenChange = (next: boolean) => {
    if (!next) onClose()
  }
  const hasUnit = unit !== undefined && unit !== null && unit !== false
  const body = picked ? (
    <div className="flex min-w-0 flex-col gap-3">
      <BattleBoardHexDetails
        board={board}
        cell={picked.cell}
        slotNumbers={slotNumbers}
        withUnit={hasUnit}
      />
      {hasUnit ? (
        <>
          <Separator />
          {unit}
        </>
      ) : null}
    </div>
  ) : null

  if (isMobile) {
    return (
      <DetailsSheet
        description={t("hexDetails")}
        descriptionHidden
        onOpenChange={onOpenChange}
        open={open}
        testId="battle-board-hex-sheet"
        title={heading}
      >
        {body}
      </DetailsSheet>
    )
  }
  return (
    <Popover onOpenChange={onOpenChange} open={open}>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent
        aria-label={title}
        className="flex w-80 flex-col gap-3"
        data-testid="battle-board-hex-popover"
        // Focus stays on the hex, so the arrow keys keep moving the pick (and the popover with it).
        onOpenAutoFocus={(event) => event.preventDefault()}
        // Picking another hex of the board moves the popover instead of closing it.
        onInteractOutside={(event) => {
          const target = event.target
          if (
            target instanceof Node &&
            element?.ownerSVGElement?.contains(target)
          )
            event.preventDefault()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          element?.focus()
        }}
        side="right"
        sideOffset={12}
      >
        <PopoverTitle>{heading}</PopoverTitle>
        {body}
      </PopoverContent>
    </Popover>
  )
}
