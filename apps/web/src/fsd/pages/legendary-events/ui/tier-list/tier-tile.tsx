import type { ComponentProps, ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Gem } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { Pressable } from "@workspace/ui/components/pressable"

import type {
  HordeRelicRating,
  LegendaryEventRosterUnit,
} from "@/entities/legendary-event"
import { EntityIcon } from "@/shared/ui"

import { TierTileDetailsBody } from "./tier-tile-details"
import {
  formatMultiplier,
  tierTileDetails,
} from "../../model/tier-list/tier-list.view-model"

/** One tile as the page renders it; untiered tiles carry the 1.0 multiplier, never an override.
 *  `relics` (its relic ratings) adds the relic mark; the multiplier stays the base one. */
export interface TierTileView {
  unitId: string
  multiplier: number
  overridden: boolean
  owned: boolean | undefined
  relics?: readonly HordeRelicRating[]
}

/** The one tier-list tile face, for heroes and enemies alike (audit L2): portrait, name and
 *  multiplier with its marks. Desktop lays them in a row (a chip that fits the whole name); mobile
 *  stacks portrait and multiplier over the truncated name in a 44px+ cell. */
export function TierChip({
  portrait,
  name,
  multiplier,
  overridden,
  relic = false,
  muted = false,
  isMobile,
  className,
  ...props
}: ComponentProps<"button"> & {
  portrait: ReactNode
  name: string
  /** The formatted multiplier ("1.9×"). */
  multiplier: string
  /** The unit has its own multiplier, not its tier's: bold primary with "*". */
  overridden: boolean
  relic?: boolean
  muted?: boolean
  isMobile: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  const multiplierNode = (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs tabular-nums",
        overridden ? "font-semibold text-primary" : "text-muted-foreground"
      )}
    >
      <span data-testid="tier-tile-multiplier">{multiplier}</span>
      {overridden ? (
        <Tooltip>
          <TooltipTrigger asChild disableTouchToggle>
            <span data-testid="tier-tile-override">
              <span aria-hidden="true">*</span>
              <span className="sr-only">{t("tierList.override")}</span>
            </span>
          </TooltipTrigger>
          <TooltipContent>{t("tierList.override")}</TooltipContent>
        </Tooltip>
      ) : null}
      {relic ? (
        <Tooltip>
          <TooltipTrigger asChild disableTouchToggle>
            <span data-testid="tier-tile-relic">
              <Gem aria-hidden="true" className="size-icon-sm" />
              <span className="sr-only">{t("tierList.relicMark")}</span>
            </span>
          </TooltipTrigger>
          <TooltipContent>{t("tierList.relicMark")}</TooltipContent>
        </Tooltip>
      ) : null}
    </span>
  )
  return (
    <Pressable
      className={cn(
        "rounded-lg border bg-card text-left",
        isMobile
          ? "flex min-h-11 w-full min-w-0 flex-col items-center gap-0.5 p-1"
          : "flex min-w-0 items-center gap-2 py-1 pr-3 pl-1",
        className
      )}
      data-muted={muted}
      data-overridden={overridden}
      {...props}
    >
      {portrait}
      {isMobile ? (
        <>
          {multiplierNode}
          <span
            className="w-full truncate text-center text-xs"
            data-testid="tier-tile-name"
          >
            {name}
          </span>
        </>
      ) : (
        <span className="flex min-w-0 flex-col">
          <span
            className={cn(
              "truncate text-sm font-medium",
              muted && "text-muted-foreground"
            )}
            data-testid="tier-tile-name"
          >
            {name}
          </span>
          {multiplierNode}
        </span>
      )}
    </Pressable>
  )
}

/** A hero's tile face: the shared chip with its portrait, owned state and relic mark. */
function TierTileButton({
  tile,
  name,
  muted,
  isMobile,
  ...props
}: ComponentProps<"button"> & {
  tile: TierTileView
  name: string
  muted: boolean
  isMobile: boolean
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const hasRelics = (tile.relics?.length ?? 0) > 0
  const multiplier = formatMultiplier(tile.multiplier, i18n.language)
  const label = t(
    tile.overridden ? "tierList.tileLabelOverride" : "tierList.tileLabel",
    { name, multiplier }
  )
  return (
    <TierChip
      aria-label={hasRelics ? `${label}, ${t("tierList.relicMark")}` : label}
      data-owned={tile.owned === undefined ? "unknown" : tile.owned}
      data-relic={hasRelics}
      data-testid="tier-list-tile"
      data-unit-id={tile.unitId}
      isMobile={isMobile}
      multiplier={multiplier}
      muted={muted}
      name={name}
      overridden={tile.overridden}
      portrait={
        <EntityIcon
          size="portrait-sm"
          alt=""
          className={cn(
            "shrink-0 rounded-full",
            muted && "opacity-50 grayscale"
          )}
          src={characterIcon(tile.unitId as UnitId)}
        />
      }
      relic={hasRelics}
      {...props}
    />
  )
}

/** A tile that opens its details: a popover anchored to it on desktop; on mobile it hands the
 *  selection to the page, which shows the details in a bottom sheet. */
export function TierTile({
  tile,
  row,
  name,
  muted,
  isMobile,
  roster,
  onOpen,
}: {
  tile: TierTileView
  /** The tile's tier row, or null for an untiered tile. */
  row: { tier: string; multiplier: number } | null
  name: string
  muted: boolean
  isMobile: boolean
  roster: readonly LegendaryEventRosterUnit[] | undefined
  onOpen: () => void
}) {
  if (isMobile) {
    return (
      <TierTileButton
        isMobile
        muted={muted}
        name={name}
        onClick={onOpen}
        tile={tile}
      />
    )
  }
  return (
    <Popover
      onOpenChange={(open) => {
        if (open) onOpen()
      }}
    >
      <PopoverTrigger asChild>
        <TierTileButton
          isMobile={false}
          muted={muted}
          name={name}
          tile={tile}
        />
      </PopoverTrigger>
      <PopoverContent align="start" data-testid="tier-tile-details-popover">
        <TierTileDetailsBody
          details={tierTileDetails(tile, row, roster)}
          name={name}
        />
      </PopoverContent>
    </Popover>
  )
}
