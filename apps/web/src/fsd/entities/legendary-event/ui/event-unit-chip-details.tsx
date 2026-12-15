import { Fragment } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  damageTypeIcon,
  progressionVisual,
  rankIcon,
} from "@workspace/game-catalog"
import { progressionRarity } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { Link } from "react-router"

import { unitLibraryPath } from "@/entities/unit/@x/legendary-event"
import { toById, useCatalogDataset } from "@/shared/local-data"
import { EntityIcon, progressionText } from "@/shared/ui"

import { unitDamageOrigins } from "../lib/damage-profile-exclusions"
import { RarityBadge } from "./rarity-badge"
import type { EventUnitChipData as UnitChipData } from "../lib/event-unit-chip-data"

/**
 * A unit's details, shared by the chip's hover/focus tooltip and its touch long-press panel: the
 * long name, then for an owned unit its rarity (badge, name, stars or wings), rank and ability
 * levels; "Not owned" for a locked unit; the name alone without a roster. Every unit then lists its
 * damage types by where they come from (melee, ranged, active and passive ability). The panel adds
 * an "Open in Library" link to the unit's page (REQ-301); the tooltip can't hold a control, so it
 * leaves it out.
 */
export function EventUnitChipDetails({
  unit,
  longName,
  footer,
}: {
  unit: UnitChipData
  longName: string
  /** Under the details: the panel's `EventUnitChipLibraryLink`. */
  footer?: ReactNode
}) {
  const { t } = useTranslation(["legendaryEvents", "progression"])
  const rarity = unit.progression ? progressionRarity(unit.progression) : null
  const visual = unit.progression ? progressionVisual(unit.progression) : null
  return (
    <span
      className="flex max-w-60 flex-col items-start gap-1 text-left text-xs"
      data-testid="unit-chip-details"
    >
      <span className="text-sm font-semibold">{longName}</span>
      {unit.owned === false ? (
        <span>{t("legendaryEvents:unitChip.notOwned")}</span>
      ) : null}
      {unit.owned && rarity ? (
        <span className="flex items-center gap-1.5">
          <RarityBadge rarity={rarity} size="icon" />
          <span>{t(`progression:rarities.${rarity}`)}</span>
          {unit.progression && visual && visual.kind !== "none" ? (
            // The short form ("Legendary 5★") for screen readers: the art is decorative.
            <span className="sr-only">
              {progressionText(t, unit.progression)}
            </span>
          ) : null}
          {visual && visual.kind === "stars" ? (
            <span className="flex items-center">
              {Array.from({ length: visual.count }, (_, index) => (
                <EntityIcon alt="" size="icon" key={index} src={visual.icon} />
              ))}
            </span>
          ) : null}
          {visual && visual.kind === "wings" ? (
            <EntityIcon
              alt=""
              className="h-3 w-auto"
              height={164}
              src={visual.icon}
              width={512}
            />
          ) : null}
        </span>
      ) : null}
      {unit.owned && unit.rank ? (
        <span className="flex items-center gap-1.5">
          <EntityIcon alt="" size="icon" src={rankIcon(unit.rank)} />
          <span>{t(`progression:ranks.${unit.rank}`)}</span>
        </span>
      ) : null}
      {unit.owned ? (
        <span className="tabular-nums">
          {t("legendaryEvents:unitChip.abilities", {
            active: unit.activeLevel,
            passive: unit.passiveLevel,
          })}
        </span>
      ) : null}
      <EventUnitChipDamage unitId={unit.unitId} />
      {footer}
    </span>
  )
}

/** The unit's damage types by where they come from, one line per source ("Melee · Physical · 3
 *  hits"); nothing until the catalog is read or for a unit it doesn't know. */
function EventUnitChipDamage({ unitId }: { unitId: string }) {
  const { t } = useTranslation(["legendaryEvents", "damageTypes"])
  const characters = useCatalogDataset("characters", toById)
  const character =
    characters.status === "ready" ? characters.data.get(unitId) : undefined
  if (!character) return null
  const origins = unitDamageOrigins(character)
  if (origins.length === 0) return null
  return (
    <span className="mt-1 flex flex-col gap-0.5" data-testid="unit-chip-damage">
      <span className="sr-only">
        {t("legendaryEvents:unitChip.damage.title")}
      </span>
      {origins.map((entry) => (
        // Whitespace between the parts keeps screen readers from running them together; the flex
        // row doesn't draw it.
        <span
          className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5"
          data-origin={entry.origin}
          key={entry.origin}
        >
          <span className="text-muted-foreground">
            {t(`legendaryEvents:unitChip.damage.${entry.origin}`)}
          </span>{" "}
          {entry.types.map((type) => (
            <Fragment key={type}>
              <span className="flex items-center gap-1">
                <EntityIcon alt="" size="icon" src={damageTypeIcon(type)} />
                <span>{t(`damageTypes:${type}`, { defaultValue: type })}</span>
              </span>{" "}
            </Fragment>
          ))}
          {entry.hits === undefined ? null : (
            <span className="text-muted-foreground tabular-nums">
              {t("legendaryEvents:unitChip.damage.hits", { count: entry.hits })}
            </span>
          )}
        </span>
      ))}
    </span>
  )
}

/** "Open in Library": the unit's Library page, which shows its abilities at the player's levels. */
export function EventUnitChipLibraryLink({ unitId }: { unitId: string }) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <Button asChild className="mt-1" size="sm" variant="outline">
      <Link
        data-testid="unit-chip-library-link"
        to={unitLibraryPath("character", unitId)}
      >
        {t("unitChip.openInLibrary")}
      </Link>
    </Button>
  )
}
