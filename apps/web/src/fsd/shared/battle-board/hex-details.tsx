import { useTranslation } from "react-i18next"

import type { BattleBoardGrid, BoardCell } from "./board-geometry"
import { hexFacts } from "./hex-facts"

/**
 * What the game's hex info says about a board's `cell`: its terrain and what it does, in the game's
 * words, its height against the ground (High Ground above it), whether units can enter it, and whose
 * deployment hex it is. With no hex picked, a hint to pick one.
 */
export function BattleBoardHexDetails({
  board,
  cell,
}: {
  board: BattleBoardGrid
  cell: BoardCell | null
}) {
  const { t } = useTranslation([
    "battleBoard",
    "terrain",
    "terrainDescriptions",
  ])
  const facts = cell ? hexFacts(board, cell) : undefined
  if (!facts) {
    return (
      <p
        aria-live="polite"
        className="text-sm text-muted-foreground"
        data-testid="battle-board-hex-details"
      >
        {t("battleBoard:pickHex")}
      </p>
    )
  }
  const description = t(`terrainDescriptions:${facts.terrain}`, {
    defaultValue: "",
  })
  const levels = Math.abs(facts.levelsAboveGround)
  const height =
    facts.levelsAboveGround > 0
      ? t("battleBoard:levelsUp", { count: levels })
      : facts.levelsAboveGround < 0
        ? t("battleBoard:levelsDown", { count: levels })
        : t("battleBoard:ground")
  const side =
    facts.side === "attacker"
      ? t("battleBoard:yourDeployment")
      : facts.slot === undefined
        ? undefined
        : t("battleBoard:enemySlot", { slot: facts.slot })
  return (
    <section
      aria-label={t("battleBoard:hexDetails")}
      aria-live="polite"
      className="flex flex-col gap-1 rounded-lg border p-3 text-sm"
      data-testid="battle-board-hex-details"
    >
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-medium">
          {t(`terrain:${facts.terrain}`, { defaultValue: facts.terrain })}
        </span>
        <span className="text-xs text-muted-foreground">
          {[
            t("battleBoard:hex", {
              column: facts.column + 1,
              row: facts.row + 1,
            }),
            height,
            side,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </p>
      {facts.impassable ? <p>{t("battleBoard:impassable")}</p> : null}
      {!facts.impassable && description ? (
        <p className="whitespace-pre-line text-muted-foreground">
          {description}
        </p>
      ) : null}
      {facts.levelsAboveGround > 0 ? (
        <p className="text-muted-foreground">
          <span className="block font-medium text-foreground">
            {t("terrain:HighGround")}
          </span>
          {t("terrainDescriptions:HighGround")}
        </p>
      ) : null}
    </section>
  )
}
