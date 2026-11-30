import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ArrowLeftRight, Check, ChevronDown, Swords } from "lucide-react"
import { guildWarZoneIcon } from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { cn } from "@workspace/ui/lib/utils"

import { EntityIcon } from "@/shared/ui"

import {
  GRID_COLUMNS,
  GRID_ROWS,
  canSwap,
  cellIndex,
  indexCell,
  zoneAt,
} from "../../lib/battlefield"
import type { BattlefieldLayout, GridCell } from "../../lib/battlefield"
import { zoneTierId } from "../../lib/season"
import type { GuildWarSeason } from "../../lib/season"
import { useGuildWarNames } from "../../model/use-guild-war-names"
import { useOverlayContainer } from "../use-overlay-container"
import { useCellLabel } from "./use-cell-label"

/** The rows top to bottom: the back row first, the Frontline trenches (row 0) at the bottom, as the
 *  game shows the battlefield. */
const CELLS_TOP_DOWN: GridCell[] = Array.from(
  { length: GRID_ROWS * GRID_COLUMNS },
  (_, index) => ({
    row: GRID_ROWS - 1 - Math.floor(index / GRID_COLUMNS),
    column: index % GRID_COLUMNS,
  })
)

/** A cell as a toggle value ("row-column"), and back. */
const cellKey = ({ row, column }: GridCell) => `${row}-${column}`
const keyCell = (key: string): GridCell | null =>
  CELLS_TOP_DOWN.find((cell) => cellKey(cell) === key) ?? null

export interface BattlefieldGridProps {
  season: GuildWarSeason | undefined
  battlefieldLevel: number
  layout: BattlefieldLayout
  /** The cells attacks were logged in, with the zone kind attacked there. */
  pinned: ReadonlyMap<number, string>
  value: GridCell | null
  onPick: (cell: GridCell, zoneId: string) => void
  onSwap: (a: GridCell, b: GridCell) => void
}

/**
 * The battlefield as a 3 × 5 grid, the Frontline trenches at the bottom: a tap picks the zone in a
 * cell (and the cell). Move zones rearranges it to match the war's battlefield: tap a zone, then the
 * cell to trade it with. The trenches stay put, and so do zones an attack was logged in.
 */
export function BattlefieldGrid({
  season,
  battlefieldLevel,
  layout,
  pinned,
  value,
  onPick,
  onSwap,
}: BattlefieldGridProps) {
  const { t } = useTranslation("guildWar")
  const { zoneName, tierName } = useGuildWarNames()
  const cellLabel = useCellLabel()
  const [moving, setMoving] = useState(false)
  const [moveFrom, setMoveFrom] = useState<GridCell | null>(null)
  const swappable = (a: GridCell, b: GridCell) =>
    season !== undefined && canSwap(season, layout, pinned, a, b)
  // Moving, a cell is offered while it can trade with another (with the source once one is picked).
  const movable = (cell: GridCell) =>
    moveFrom
      ? cellIndex(moveFrom) === cellIndex(cell) || swappable(moveFrom, cell)
      : layout.some((_, index) => swappable(cell, indexCell(index)))
  const tierAt = (zoneId: string | undefined) =>
    season && zoneId ? zoneTierId(season, battlefieldLevel, zoneId) : undefined

  const pickedKey = moving
    ? moveFrom && cellKey(moveFrom)
    : value && cellKey(value)
  const change = (next: string) => {
    const cell = keyCell(next)
    const zoneId = cell && zoneAt(layout, cell)
    if (!moving) {
      // Tapping the picked cell again keeps it picked.
      if (cell && zoneId) onPick(cell, zoneId)
      return
    }
    if (moveFrom && cell) onSwap(moveFrom, cell)
    setMoveFrom(moveFrom ? null : cell)
  }

  return (
    <div className="flex flex-col gap-2" data-testid="guild-war-grid">
      <ToggleGroup
        aria-label={t("target.grid")}
        className="grid w-full grid-cols-3 items-stretch"
        onValueChange={change}
        spacing={1.5}
        type="single"
        value={pickedKey ?? ""}
      >
        {CELLS_TOP_DOWN.map((cell) => {
          const zoneId = zoneAt(layout, cell)
          const zone = season?.zones.find((entry) => entry.id === zoneId)
          const tierId = tierAt(zoneId)
          const offered = moving ? movable(cell) : tierId !== undefined
          return (
            <ToggleGroupItem
              aria-label={zoneId ? cellLabel(season, zoneId, cell) : undefined}
              className={cn(
                "relative h-auto min-h-16 w-full min-w-0 flex-col gap-0.5 rounded-lg border p-1",
                cell.row === 0 && "bg-muted",
                "data-[state=on]:border-primary"
              )}
              data-testid={`guild-war-cell-${cell.row}-${cell.column}`}
              disabled={!zone || !offered}
              key={cellKey(cell)}
              value={cellKey(cell)}
            >
              {zone ? (
                <EntityIcon
                  alt=""
                  className="object-contain"
                  size="icon-md"
                  src={guildWarZoneIcon(zone.visualId)}
                />
              ) : null}
              <span className="line-clamp-2 w-full text-xs/tight font-medium wrap-break-word whitespace-normal">
                {zoneId ? zoneName(season, zoneId) : ""}
              </span>
              {tierId ? (
                <span className="w-full truncate text-xs/tight text-muted-foreground">
                  {tierName(tierId)}
                </span>
              ) : null}
              {pinned.has(cellIndex(cell)) ? (
                <Swords
                  aria-label={t("target.attackedHere")}
                  className="absolute top-1 right-1 size-icon-sm text-muted-foreground"
                />
              ) : null}
            </ToggleGroupItem>
          )
        })}
      </ToggleGroup>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {moving ? t("target.moveHint") : t("target.gridHint")}
        </p>
        <Button
          onClick={() => {
            setMoving((current) => !current)
            setMoveFrom(null)
          }}
          size="sm"
          variant="ghost"
        >
          {moving ? (
            <Check data-icon="inline-start" />
          ) : (
            <ArrowLeftRight data-icon="inline-start" />
          )}
          {moving ? t("target.moveDone") : t("target.moveZones")}
        </Button>
      </div>
    </div>
  )
}

/** The toolbar's zone field: the picked zone and cell, opening the battlefield grid to pick
 *  another. */
export function ZoneGridField({
  labelId,
  zoneId,
  disabled,
  ...grid
}: Omit<BattlefieldGridProps, "onPick"> & {
  labelId: string
  zoneId: string | null
  disabled: boolean
  onPick: (cell: GridCell, zoneId: string) => void
}) {
  const { t } = useTranslation("guildWar")
  const cellLabel = useCellLabel()
  const [open, setOpen] = useState(false)
  const {
    setTrigger,
    container,
    onOpenChange: onOverlayOpenChange,
  } = useOverlayContainer()
  const zone = grid.season?.zones.find((entry) => entry.id === zoneId)
  return (
    <Popover
      onOpenChange={(next) => {
        onOverlayOpenChange(next)
        setOpen(next)
      }}
      open={open}
    >
      <PopoverTrigger asChild>
        <Button
          aria-labelledby={labelId}
          className="min-w-40 justify-between"
          data-testid="guild-war-zone-trigger"
          disabled={disabled}
          ref={setTrigger}
          variant="outline"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            {zone ? (
              <EntityIcon
                alt=""
                className="object-contain"
                size="icon"
                src={guildWarZoneIcon(zone.visualId)}
              />
            ) : null}
            <span className="truncate">
              {zoneId
                ? cellLabel(grid.season, zoneId, grid.value)
                : t("target.zonePlaceholder")}
            </span>
          </span>
          <ChevronDown aria-hidden="true" className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={t("target.grid")}
        className="w-80 max-w-[calc(100vw-2rem)]"
        container={container}
      >
        <BattlefieldGrid
          {...grid}
          onPick={(cell, picked) => {
            grid.onPick(cell, picked)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
