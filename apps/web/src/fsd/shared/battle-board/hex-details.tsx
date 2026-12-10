import { useTranslation } from "react-i18next"
import { BanIcon } from "lucide-react"
import { tileIcon } from "@workspace/game-catalog"
import type { TileIcon } from "@workspace/game-catalog"
import { cn } from "@workspace/ui/lib/utils"

import type { BattleBoardGrid, BoardCell } from "./board-geometry"
import { hexFacts } from "./hex-facts"
import type { HexFacts } from "./hex-facts"

/** The game's glyph for each terrain its hex info draws one for (water and walls have none). */
const TERRAIN_GLYPHS: Partial<Record<string, TileIcon>> = {
  Grass: "normal",
  DryBush: "tallGrass",
  Swamp: "razorWire",
  Bridge: "bridge",
  FirstAid: "healing",
  BrokenIce: "ice",
  Trench: "trench",
}

/** A terrain's glyph on a dark plate (the game draws them white, on its dark hex info panel). */
function TerrainGlyph({ terrain }: { terrain: string | undefined }) {
  const glyph = terrain ? TERRAIN_GLYPHS[terrain] : undefined
  return (
    <span className="flex size-icon-2xl shrink-0 items-center justify-center rounded-md bg-(--overlay)">
      {glyph ? (
        <img
          alt=""
          className="size-icon-lg object-contain"
          data-testid="battle-board-terrain-glyph"
          src={tileIcon(glyph)}
        />
      ) : (
        <BanIcon
          aria-hidden
          className="size-icon text-(--overlay-foreground)"
        />
      )}
    </span>
  )
}

/** Whose deployment hex it is, or what else the board marks it as. */
function useRoleText(): (
  facts: HexFacts,
  slotNumbers: boolean
) => string | undefined {
  const { t } = useTranslation("battleBoard")
  return (facts, slotNumbers) => {
    if (facts.side === "attacker") return t("yourDeployment")
    if (facts.marker === "boss") return t("role.boss")
    if (facts.side === "defender")
      return slotNumbers && facts.slot !== undefined
        ? t("enemySlot", { slot: facts.slot })
        : t("role.defender")
    if (facts.marker) return t(`role.${facts.marker}`)
    return undefined
  }
}

/**
 * What the game's hex info says about a board's `cell`, under a title that names its terrain: the
 * terrain's glyph with its height against the board's ground and its role (whose deployment hex,
 * a wave spawn point, a boss start, a door's trigger), what the terrain does in the game's words
 * (or that no unit can enter it), High Ground when it is raised, and what a wave spawn point or a
 * door's trigger does. `withUnit` (a unit's details follow) leaves out plain Normal Terrain's
 * description; `slotNumbers` names an enemy hex by the slot the board numbers (Guild War).
 */
export function BattleBoardHexDetails({
  board,
  cell,
  withUnit = false,
  slotNumbers = false,
  className,
}: {
  board: BattleBoardGrid
  cell: BoardCell
  withUnit?: boolean
  slotNumbers?: boolean
  className?: string
}) {
  const { t } = useTranslation([
    "battleBoard",
    "terrain",
    "terrainDescriptions",
  ])
  const roleText = useRoleText()
  const facts = hexFacts(board, cell)
  if (!facts) return null
  const levels = Math.abs(facts.levelsAboveGround)
  const height =
    facts.levelsAboveGround > 0
      ? t("battleBoard:levelsUp", { count: levels })
      : facts.levelsAboveGround < 0
        ? t("battleBoard:levelsDown", { count: levels })
        : t("battleBoard:ground")
  const description = facts.impassable
    ? t("battleBoard:impassable")
    : withUnit && facts.terrain === "Grass"
      ? ""
      : t(`terrainDescriptions:${facts.terrain}`, { defaultValue: "" })
  const note =
    facts.marker === "wave" || facts.marker === "trigger"
      ? t(`battleBoard:roleNote.${facts.marker}`)
      : undefined
  return (
    <section
      aria-label={t("battleBoard:hexDetails")}
      className={cn("flex flex-col gap-2 text-sm", className)}
      data-testid="battle-board-hex-details"
    >
      <div className="flex items-center gap-3">
        <TerrainGlyph terrain={facts.terrain} />
        <p className="text-muted-foreground">
          {[height, roleText(facts, slotNumbers)].filter(Boolean).join(" · ")}
        </p>
      </div>
      {description ? (
        <p className="whitespace-pre-line text-muted-foreground">
          {description}
        </p>
      ) : null}
      {facts.levelsAboveGround > 0 ? (
        <div className="flex items-center gap-3">
          <span className="flex size-icon-2xl shrink-0 items-center justify-center rounded-md bg-(--overlay)">
            <img
              alt=""
              className="size-icon-lg object-contain"
              src={tileIcon("elevation")}
            />
          </span>
          <p className="text-muted-foreground">
            <span className="block font-medium text-foreground">
              {t("terrain:HighGround")}
            </span>
            {t("terrainDescriptions:HighGround")}
          </p>
        </div>
      ) : null}
      {note ? <p className="text-muted-foreground">{note}</p> : null}
    </section>
  )
}
