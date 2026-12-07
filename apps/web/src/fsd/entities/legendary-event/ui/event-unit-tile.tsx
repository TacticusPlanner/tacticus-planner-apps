import { useTranslation } from "react-i18next"
import { characterIcon, rankIcon } from "@workspace/game-catalog"
import { progressionRarity } from "@workspace/game-domain"
import type { UnitId } from "@workspace/game-domain"
import { cn } from "@workspace/ui/lib/utils"

import {
  CompactStars,
  EntityIcon,
  portraitClassName,
  progressionText,
} from "@/shared/ui"

import type { EventUnitChipData } from "../lib/event-unit-chip-data"
import { useEventUnitChipNames } from "../model/use-event-unit-chip-names"
import { RarityBadge } from "./rarity-badge"

/**
 * A unit as a still tile, for an image a player shares: the portrait with its rarity badge and
 * rank icon, then its name, its stars and its active and passive levels, everything printed (no
 * details on hover, unlike `EventUnitChip`). A unit the player does not own is greyed out and
 * reads "Locked"; with no roster only the portrait and name show.
 */
export function EventUnitTile({
  unit,
  className,
}: {
  unit: EventUnitChipData
  className?: string
}) {
  const names = useEventUnitChipNames()(unit.unitId)
  const owned = unit.owned === true
  const locked = unit.owned === false
  const rarity =
    owned && unit.progression ? progressionRarity(unit.progression) : null
  const label = useTileLabel(unit, names.longName)
  return (
    <span
      aria-label={label}
      className={cn(
        "flex w-12 min-w-0 flex-col items-center gap-0.5",
        className
      )}
      data-owned={unit.owned === undefined ? undefined : String(owned)}
      data-testid="event-unit-tile"
      data-unit-id={unit.unitId}
      role="img"
    >
      <span aria-hidden="true" className="relative">
        <span
          className={cn(
            "block overflow-hidden rounded-full bg-portrait",
            portraitClassName("portrait-sm"),
            locked && "opacity-60 grayscale"
          )}
        >
          <EntityIcon
            alt=""
            className="size-full object-cover"
            src={characterIcon(unit.unitId as UnitId)}
          />
        </span>
        {rarity ? (
          <RarityBadge className="absolute -bottom-1 -left-1" rarity={rarity} />
        ) : null}
        {owned && unit.rank ? (
          <EntityIcon
            alt=""
            className="absolute -right-1.5 -bottom-1 drop-shadow-[0_0_1px_rgb(0_0_0/0.6)]"
            size="icon"
            src={rankIcon(unit.rank)}
          />
        ) : null}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 w-full truncate text-center text-xs/4 font-semibold",
          locked && "text-muted-foreground"
        )}
      >
        {names.displayName}
      </span>
      {owned && unit.progression ? (
        <span aria-hidden="true" className="flex h-4 items-center">
          <CompactStars className="gap-0.5" progression={unit.progression} />
        </span>
      ) : null}
      <TileLevels unit={unit} />
    </span>
  )
}

/** The tile's accessible name: the unit's long name, then its rarity with stars, rank and ability
 *  levels when owned, or "Not owned". */
function useTileLabel(unit: EventUnitChipData, longName: string): string {
  const { t } = useTranslation(["progression", "common"])
  if (unit.owned === false) {
    return `${longName}, ${t("common:unitTile.notOwned")}`
  }
  if (unit.owned !== true) return longName
  return [
    longName,
    unit.progression ? progressionText(t, unit.progression) : undefined,
    unit.rank ? t(`progression:ranks.${unit.rank}`) : undefined,
    t("common:unitTile.characterAbilities", {
      first: unit.activeLevel,
      second: unit.passiveLevel,
    }),
  ]
    .filter(Boolean)
    .join(", ")
}

/** The bottom line: "A40 P35" for an owned unit, "Locked" for one the player does not own. */
function TileLevels({ unit }: { unit: EventUnitChipData }) {
  const { t } = useTranslation("legendaryEvents")
  if (unit.owned === true) {
    return (
      <span
        aria-hidden="true"
        className="text-xs/4 font-bold whitespace-nowrap tabular-nums"
        data-testid="event-unit-tile-abilities"
      >
        <span className="font-medium">A</span>
        {unit.activeLevel} <span className="font-medium">P</span>
        {unit.passiveLevel}
      </span>
    )
  }
  if (unit.owned === false) {
    return (
      <span aria-hidden="true" className="text-xs/4 text-muted-foreground">
        {t("eventBoard.locked")}
      </span>
    )
  }
  return null
}
