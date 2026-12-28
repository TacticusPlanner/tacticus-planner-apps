import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Check, ChevronLeft, ChevronRight, MapPin, ZoomIn } from "lucide-react"
import {
  battleBoardImage,
  battleBoardImageLarge,
  characterIcon,
} from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"

import {
  BattleBoard,
  BattleBoardHexOverlay,
  BattleBoardLegend,
  boardGeometry,
} from "@/shared/battle-board"
import type { PickedHex } from "@/shared/battle-board"
import { useUnitName } from "@/shared/unit-name"
import {
  EntityIcon,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"

import type { GuildWarSeason } from "../../lib/season"
import { enemiesOnBoard } from "../../model/board-enemies"

/** An enemy character noted for the attack, standing on a picked hex: its portrait and name. */
function NotedEnemy({ unitId }: { unitId: string }) {
  const { t } = useTranslation("guildWar")
  const unitName = useUnitName()
  const name = unitName("Character", unitId)
  return (
    <div
      className="flex min-w-0 items-center gap-3"
      data-testid="guild-war-hex-enemy"
    >
      <EntityIcon
        alt=""
        size="portrait-sm"
        src={characterIcon(unitId as UnitId)}
      />
      <div className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{name}</span>
        <span className="text-xs text-muted-foreground">
          {t("enemy.fromNotes")}
        </span>
      </div>
    </div>
  )
}

/**
 * One board at full dialog width (a full-screen sheet on phones, where it grows into the sheet's
 * whole height instead of a square), from the 1080 px art cropped to its battle grid with the
 * deployment and blocked hexes marked (and what they mean) and the enemy's slots numbered, with the
 * previous and next board of the pool and Pick this map (Picked once it is the attack's). The enemy
 * characters noted for the attack stand on the enemy slots in the order they were listed. A hex can
 * be picked to see its terrain, then who stands on it, as on every other board
 * (`BattleBoardHexOverlay`: a popover on desktop, a details sheet on phones).
 */
function MapViewer({
  season,
  index,
  onIndexChange,
  value,
  onPick,
  onClose,
  enemies,
}: {
  season: GuildWarSeason
  index: number
  onIndexChange: (index: number) => void
  value: string | null
  onPick: (boardId: string) => void
  onClose: () => void
  enemies: readonly string[]
}) {
  const { t } = useTranslation(["guildWar", "battleBoard"])
  const unitName = useUnitName()
  const isMobile = useIsMobile()
  // The picked hex, of the board it was picked on: moving to another board clears it.
  const [picked, setPicked] = useState<(PickedHex & { index: number }) | null>(
    null
  )
  const count = season.maps.length
  const map = season.maps[index]
  const large = map ? battleBoardImageLarge(map.boardId) : undefined
  if (!map || !large) return null
  const isPicked = map.boardId === value
  const step = (by: number) => onIndexChange((index + by + count) % count)
  const board = map.board && boardGeometry(map.board) ? map.board : undefined
  const current = picked?.index === index ? picked : null
  const placed = board ? enemiesOnBoard(board, enemies) : []
  const units = placed.flatMap((enemy) => {
    const src = characterIcon(enemy.unitId as UnitId)
    if (!src) return []
    const name = unitName("Character", enemy.unitId)
    return [
      {
        column: enemy.column,
        row: enemy.row,
        src,
        label: t("battleBoard:unitOnSlot", { name, slot: enemy.slot }),
      },
    ]
  })
  const enemy = current
    ? placed.find(
        (entry) =>
          entry.column === current.cell.column && entry.row === current.cell.row
      )
    : undefined
  return (
    <ResponsiveDialog
      data-testid="guild-war-map-viewer"
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      open
      width="wide"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>
          {t("enemy.mapOption", { number: index + 1 })}{" "}
          <span
            className="font-normal text-muted-foreground"
            data-testid="guild-war-map-name"
          >
            · {map.boardId}
          </span>
        </ResponsiveDialogTitle>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody className="gap-2 max-md:px-2">
        <BattleBoard
          alt={t("enemy.mapOption", { number: index + 1 })}
          board={map.board}
          className="w-full rounded-lg max-md:min-h-0 max-md:flex-1 md:aspect-square"
          fit="contain"
          numberSlots
          onSelect={(cell, element) => setPicked({ index, cell, element })}
          selected={current?.cell ?? null}
          src={large}
          units={units}
        />
        {board ? (
          <>
            <BattleBoardLegend />
            <p className="text-xs text-muted-foreground">
              {t("battleBoard:pickHex")}
            </p>
            {units.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                {t("battleBoard:enemiesInOrder")}
              </p>
            ) : null}
          </>
        ) : null}
        <BattleBoardHexOverlay
          board={board}
          isMobile={isMobile}
          onClose={() => setPicked(null)}
          picked={current}
          slotNumbers
          unit={enemy ? <NotedEnemy unitId={enemy.unitId} /> : undefined}
        />
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        <IconButton
          label={t("enemy.previousMap")}
          onClick={() => step(-1)}
          variant="outline"
        >
          <ChevronLeft />
        </IconButton>
        <IconButton
          label={t("enemy.nextMap")}
          onClick={() => step(1)}
          variant="outline"
        >
          <ChevronRight />
        </IconButton>
        <span className="flex-1" />
        <Button
          disabled={isPicked}
          onClick={() => {
            onPick(map.boardId)
            onClose()
          }}
        >
          {isPicked ? <Check data-icon="inline-start" /> : null}
          {isPicked ? t("enemy.mapPicked") : t("enemy.pickMap")}
        </Button>
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}

/**
 * The map of an attack, picked from the season's map pool by its board picture (any lineup can be
 * on any pool board: maps are not tied to a zone). Optional: tapping the picked board again clears
 * it. Each board shows its art cropped to the battle grid with the deployment hexes marked, as the
 * game's deploy screen does. Its magnifier opens it large (`MapViewer`), where it can be picked too.
 * A board with no picture shipped yet shows its number.
 */
export function MapPicker({
  season,
  value,
  onChange,
  enemies = [],
  warBoardId = null,
}: {
  season: GuildWarSeason
  value: string | null
  onChange: (boardId: string | null) => void
  /** The board the game file says this war uses for the zone: marked "This war's map". */
  warBoardId?: string | null
  /** The enemy characters noted for the attack, in the order listed: the large viewer stands them on
   *  the enemy slots. */
  enemies?: readonly string[]
}) {
  const { t } = useTranslation("guildWar")
  const [viewing, setViewing] = useState<number | null>(null)
  return (
    <>
      <ToggleGroup
        aria-label={t("enemy.map")}
        className="grid w-full grid-cols-3 gap-2 @md:grid-cols-5"
        data-testid="guild-war-enemy-map"
        onValueChange={(next) => onChange(next === "" ? null : next)}
        spacing={2}
        type="single"
        value={value ?? ""}
      >
        {season.maps.map((map, index) => {
          const thisWar = map.boardId === warBoardId
          const option = t("enemy.mapOption", { number: index + 1 })
          // The mark is a picture only, so its words go in the name.
          const label = thisWar ? `${option}, ${t("auto.warMap")}` : option
          const image = battleBoardImage(map.boardId)
          return (
            // The magnifier sits beside the board's toggle, never inside it (no button in a button).
            <div className="relative" key={map.boardId}>
              <ToggleGroupItem
                aria-label={label}
                className="relative aspect-square h-auto w-full overflow-hidden rounded-lg border-2 border-transparent p-0 data-[state=on]:border-primary data-[state=on]:bg-transparent"
                data-board={map.boardId}
                value={map.boardId}
              >
                {image ? (
                  <BattleBoard
                    alt=""
                    board={map.board}
                    className="size-full"
                    fit="cover"
                    lazy
                    src={image}
                  />
                ) : (
                  <span className="flex size-full items-center justify-center bg-muted text-sm text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                )}
                {/* The game's board name, so a board can be told apart and looked up by it. */}
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 truncate bg-background/80 px-1 text-xs text-foreground"
                >
                  {map.boardId}
                </span>
                {/* Top left, clear of the magnifier at the top right. */}
                {thisWar ? (
                  <span
                    aria-hidden
                    className="absolute top-1 left-1 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground"
                    data-testid="guild-war-war-board"
                  >
                    <MapPin className="size-icon-xs" />
                  </span>
                ) : null}
              </ToggleGroupItem>
              {image ? (
                <IconButton
                  className="absolute top-1 right-1 bg-background/80"
                  label={t("enemy.zoomMap", { number: index + 1 })}
                  onClick={() => setViewing(index)}
                  size="icon-sm"
                  variant="ghost"
                >
                  <ZoomIn />
                </IconButton>
              ) : null}
            </div>
          )
        })}
      </ToggleGroup>
      {/* What the pin on a board means; screen readers get it in the board's name. */}
      {season.maps.some((map) => map.boardId === warBoardId) ? (
        <p
          aria-hidden
          className="flex items-center gap-1.5 text-xs text-muted-foreground"
        >
          <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <MapPin className="size-icon-xs" />
          </span>
          {t("auto.warMap")}
        </p>
      ) : null}
      {viewing === null ? null : (
        <MapViewer
          enemies={enemies}
          index={viewing}
          onClose={() => setViewing(null)}
          onIndexChange={setViewing}
          onPick={onChange}
          season={season}
          value={value}
        />
      )}
    </>
  )
}
