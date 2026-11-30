import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronDown } from "lucide-react"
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
  attackedCells,
  cellFits,
  cellIndex,
} from "../../lib/battlefield"
import type { GridCell } from "../../lib/battlefield"
import type { GuildWarSeason } from "../../lib/season"
import { useGuildWarNames } from "../../model/use-guild-war-names"
import type { GuildWarAttack } from "../../model/types"
import { useOverlayContainer } from "../use-overlay-container"
import { useLocationLabel } from "./use-cell-label"

/** The rows top to bottom: the back row first, the Frontline trenches (row 0) at the bottom, as the
 *  game shows the battlefield. */
const ROWS_TOP_DOWN = Array.from(
  { length: GRID_ROWS },
  (_, index) => GRID_ROWS - 1 - index
)
const COLUMNS = Array.from({ length: GRID_COLUMNS }, (_, index) => index)

/** A cell as a toggle value ("row-column"), and back. */
const cellKey = ({ row, column }: GridCell) => `${row}-${column}`
function keyCell(key: string): GridCell | null {
  const [row, column] = key.split("-").map(Number)
  return row === undefined || column === undefined ? null : { row, column }
}

export interface LocationGridProps {
  season: GuildWarSeason | undefined
  /** The zone the attack is at; the cells it can't be in are off. */
  zoneId: string | null
  /** The war's other attacks: the cells they were logged in show the zone attacked there. */
  attacks: readonly GuildWarAttack[]
  value: GridCell | null
  onChange: (cell: GridCell | null) => void
}

/**
 * Where on the battlefield the zone is, as a 3 × 5 grid with the Frontline trenches at the bottom.
 * Optional: tapping the picked cell again clears it. Cells an attack was logged in show that zone,
 * and a cell the zone can't be in (the trenches for any other zone, another zone's cell, or more
 * cells than the zone has copies) is off.
 */
export function LocationGrid({
  season,
  zoneId,
  attacks,
  value,
  onChange,
}: LocationGridProps) {
  const { t } = useTranslation("guildWar")
  const { zoneName } = useGuildWarNames()
  const locationLabel = useLocationLabel()
  const attacked = attackedCells(season, attacks)
  const zoneOf = (id: string | undefined) =>
    season?.zones.find((entry) => entry.id === id)
  const picked = zoneOf(zoneId ?? undefined)
  return (
    <div className="flex flex-col gap-2" data-testid="guild-war-grid">
      <ToggleGroup
        aria-label={t("target.grid")}
        className="grid w-full grid-cols-3 items-stretch"
        onValueChange={(next) => onChange(keyCell(next))}
        spacing={1.5}
        type="single"
        value={value ? cellKey(value) : ""}
      >
        {ROWS_TOP_DOWN.flatMap((row) =>
          COLUMNS.map((column) => {
            const cell = { row, column }
            const here = zoneOf(attacked.get(cellIndex(cell)))
            const isPicked = value?.row === row && value.column === column
            const shown = isPicked ? (picked ?? here) : here
            const location = locationLabel(cell)
            return (
              <ToggleGroupItem
                aria-label={
                  here
                    ? t("target.locationAttacked", {
                        location,
                        zone: zoneName(season, here.id),
                      })
                    : location
                }
                className={cn(
                  "relative h-auto min-h-14 w-full min-w-0 flex-col gap-0.5 rounded-lg border p-1",
                  row === 0 && "bg-muted",
                  "data-[state=on]:border-primary"
                )}
                data-testid={`guild-war-cell-${row}-${column}`}
                disabled={!cellFits(season, zoneId, cell, attacks)}
                key={cellKey(cell)}
                value={cellKey(cell)}
              >
                {shown ? (
                  <>
                    <EntityIcon
                      alt=""
                      className="object-contain"
                      size="icon-md"
                      src={guildWarZoneIcon(shown.visualId)}
                    />
                    <span className="line-clamp-2 w-full text-xs/tight font-medium wrap-break-word whitespace-normal">
                      {zoneName(season, shown.id)}
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    {location}
                  </span>
                )}
              </ToggleGroupItem>
            )
          })
        )}
      </ToggleGroup>
      <p className="text-xs text-muted-foreground">{t("target.gridHint")}</p>
    </div>
  )
}

/** The toolbar's location field: the picked cell, opening the battlefield grid to pick another. */
export function LocationField({
  labelId,
  disabled,
  ...grid
}: LocationGridProps & {
  labelId: string
  disabled: boolean
}) {
  const { t } = useTranslation("guildWar")
  const locationLabel = useLocationLabel()
  const [open, setOpen] = useState(false)
  const {
    setTrigger,
    container,
    onOpenChange: onOverlayOpenChange,
  } = useOverlayContainer()
  let text = t("target.locationPlaceholder")
  if (grid.value) text = locationLabel(grid.value)
  else if (!grid.zoneId) text = t("target.locationNeedsZone")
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
          className="min-w-32 justify-between"
          data-testid="guild-war-location-trigger"
          disabled={disabled || !grid.zoneId}
          ref={setTrigger}
          variant="outline"
        >
          <span className="truncate">{text}</span>
          <ChevronDown aria-hidden="true" className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={t("target.grid")}
        className="w-80 max-w-[calc(100vw-2rem)]"
        container={container}
      >
        <LocationGrid
          {...grid}
          onChange={(cell) => {
            grid.onChange(cell)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
