import { useEffect, useId, useRef, useState } from "react"
import type { CSSProperties, RefObject } from "react"
import { useTranslation } from "react-i18next"
import { characterIcon, rankIcon, traitIcon } from "@workspace/game-catalog"
import { progressionRarity } from "@workspace/game-domain"
import type { UnitId } from "@workspace/game-domain"
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@workspace/ui/components/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { useLongPress } from "@workspace/ui/hooks/use-long-press"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { ItemIcon } from "@/shared/equipment"
import { EntityIcon, portraitClassName } from "@/shared/ui"

import type { EventUnitChipData } from "../lib/event-unit-chip-data"
import { chipRankTone, tileRankTone } from "../lib/chip-rank-tone"
import { eventUnitChipLayout } from "../lib/event-unit-chip-layout"
import type { EventUnitChipLayout } from "../lib/event-unit-chip-layout"
import { useUnitTileSettings } from "../model/unit-tile-view"
import { useEventUnitChipNames } from "../model/use-event-unit-chip-names"
import {
  EventUnitChipDetails,
  EventUnitChipLibraryLink,
} from "./event-unit-chip-details"
import { RarityBadge } from "./rarity-badge"

/** One layout's classes for the chip's parts. */
interface LayoutLooks {
  root: string
  name: string
  abilities: string
  portraitBox: string
  portrait: string
  badge: string
  /** The rarity badge's size on the portrait, when not the default `icon-sm`. */
  badgeSize?: "icon-md"
  /** Set when the rarity and rank badges can leave the portrait for a row of their own under it:
   *  that row's classes. Without it they sit on the portrait's corners (`absolute`). */
  badgeRow?: string
  rank: string
  rankSize: "icon-sm" | "icon" | "icon-md"
  /** Set when the rank icon sits on the portrait's corner (opposite the rarity badge) instead of
   *  in its own grid cell: the corner's position classes. */
  rankOnPortrait?: string
  traits: string
}

// The parts, the same in the row and stack layouts: a `portrait-sm` (40px) portrait with an `icon-sm` (16px)
// rarity badge on its bottom-left corner, and an `icon` (20px) rank icon (UI style guide, rule 6).
const PARTS = {
  portraitBox: "mr-1",
  portrait: portraitClassName("portrait-sm"),
  badge: "-bottom-1 -left-1",
  rank: "mr-1",
  rankSize: "icon" as const,
  traits: "ml-1 hidden @[7.5rem]:flex",
}

// Tailwind only generates classes it finds spelled out, so each layout's are written in full.
// Stack (N4): the name across the top, portrait, rank, levels (stacked) and traits under it.
const STACK: LayoutLooks = {
  root: "[grid-template-areas:'name_name_name_name''portrait_rank_abilities_traits'] px-1 pt-0.5 pb-1",
  name: "mb-1",
  abilities: "",
  ...PARTS,
}
// Row (N1): the name beside the portrait and rank, the levels side by side under the name.
const ROW: LayoutLooks = {
  root: "[grid-template-areas:'portrait_rank_name_traits''portrait_rank_abilities_traits'] px-1 py-1",
  name: "",
  abilities: "flex-row gap-2",
  ...PARTS,
}
// Tile (board columns, V1 style, feedback Dec 9): a square-edged row, a `portrait-xs` (32px)
// portrait and an `icon-md` (24px) rank icon, then the name over the ability levels.
const TILE: LayoutLooks = {
  root: "[grid-template-areas:'portrait_rank_name_traits''portrait_rank_abilities_traits'] rounded-sm border-0 px-1 py-1",
  name: "",
  abilities: "flex-row gap-1.5",
  portraitBox: "mr-1",
  portrait: portraitClassName("portrait-xs"),
  badge: "-bottom-1 -left-1",
  rank: "mr-1",
  rankSize: "icon-md",
  traits: "ml-1 hidden @[7.5rem]:flex",
}
// Pick (the team editor's unit rows, feedback Dec 10): the tile with a `portrait-sm` (40px) portrait,
// so a row reaches the 48px touch height.
const PICK: LayoutLooks = {
  ...TILE,
  root: "[grid-template-areas:'portrait_rank_name_traits''portrait_rank_abilities_traits'] rounded-sm border-0 px-1 py-0.5",
  portrait: portraitClassName("portrait-sm"),
}
// Card (team card members, five to a row, feedback Dec 9): the portrait with the rarity badge and
// the rank icon on its bottom corners (feedback Dec 10: a rank icon in its own column shrank with a
// narrow card), then the name and the levels under it, centred; the traits under those. Both
// badges are `icon-md` (24px), as the rank is on the board's tiles and the team editor's rows: a
// rank's tiers (I, II, III) differ only by small marks that don't read apart at 16px (REQ-303). A
// card at least 6rem wide (desktop) shows a `portrait-md` (64px) portrait with the badges on its
// corners, about a third of it; a narrower one (phones) keeps `portrait-sm` (40px) and puts the two
// badges side by side in a row under it, so they don't cover the face.
// The portrait's column takes the width the rank column leaves (none while the rank sits on the
// portrait): with two auto columns a long name spread its extra width over both, pushing the
// portrait left of the name's centre (feedback Dec 10).
const CARD: LayoutLooks = {
  root: "[grid-template-areas:'portrait_rank''name_name''abilities_abilities''traits_traits'] grid-cols-[minmax(0,1fr)_auto] justify-items-center rounded-md border-0 px-0.5 pt-1 pb-0.5 text-center",
  name: "mt-1 w-full text-xs/4",
  abilities: "flex-row justify-center gap-1",
  portraitBox: "flex flex-col items-center",
  portrait: `${portraitClassName("portrait-sm")} @[6rem]:size-portrait-md`,
  badgeRow: "mt-0.5 flex justify-center gap-0.5 @[6rem]:contents",
  badge: "@[6rem]:absolute @[6rem]:-bottom-1 @[6rem]:-left-1.5",
  badgeSize: "icon-md",
  rank: "-ml-3 self-end",
  rankSize: "icon-md",
  rankOnPortrait: "@[6rem]:absolute @[6rem]:-right-1.5 @[6rem]:-bottom-1",
  traits: "mt-0.5 flex justify-center",
}

/** The classes for a layout's parts: row (N1), stack (N4) or tile (a board column). */
function layoutClasses(layout: EventUnitChipLayout): LayoutLooks {
  if (layout.kind === "row") return ROW
  if (layout.kind === "stack") return STACK
  if (layout.kind === "card") return CARD
  if (layout.kind === "pick") return PICK
  return TILE
}

/** Activating the chip, when it is itself the control (the Event board's unit table). */
export interface EventUnitChipAction {
  onActivate: () => void
  /** What activating does, as the button's accessible description. */
  hint: string
  testId?: string
  /** -1 keeps the chip out of the Tab order, where its table moves focus with the arrow keys. */
  tabIndex?: number
}

/**
 * One unit on the event page (the Event board, team cards, the team picker, token cards): its name,
 * its portrait with a rarity letter badge, its rank icon and its active and passive ability
 * levels. Each place uses one layout for all its chips (see `eventUnitChipLayout`): team and
 * token cards show the name beside the portrait (a row, design N1); the Event board's columns
 * show V1-style tiles (the name after the rank icon, on the rank colour); a nameless chip (the
 * team picker) stacks (design N4). The account's unit tile view (`useUnitTileSettings`, V1's "Unit tile view") picks which
 * parts show: portrait, name, rarity, rank, rank shading (the rank colour tint), each ability
 * level, the Healer/Mechanic icon and the equipped relic. It always shows the portrait or the name. Ascension stars
 * show only in the details. A unit the player does not own is muted and reads "Locked"; with no roster only the name and portrait show. A Healer or
 * Mechanic shows its trait icon at the end when the chip sits in a container (`@container`) wide
 * enough for it.
 *
 * Hover or keyboard focus shows the unit's details (long name, rarity with stars, rank, ability
 * levels); on touch a long-press opens them in a panel and a tap keeps the chip's action. With
 * `action` the chip is itself a button. With `focusable` (a team card) it is a button that opens
 * the details panel. Otherwise it is a plain span, as it sits inside another control (a picker
 * tile).
 */
export function EventUnitChip({
  unit,
  showName = true,
  fill = false,
  action,
  focusable = false,
  card = false,
  pick = false,
  className,
}: {
  unit: EventUnitChipData
  /** Off where the surrounding tile already names the unit (the team picker). */
  showName?: boolean
  /** Fill the container's width (a table column) instead of sizing to the content. */
  fill?: boolean
  action?: EventUnitChipAction
  /** Without `action`: be a button that opens the details, so they can be read without a pointer
   *  or a long-press. */
  focusable?: boolean
  /** A team card member: portrait over name and levels, filling its grid cell. */
  card?: boolean
  /** A row of the team editor's unit list: the board's tile with a bigger portrait. */
  pick?: boolean
  className?: string
}) {
  const { t } = useTranslation([
    "legendaryEvents",
    "common",
    "progression",
    "traits",
  ])
  const names = useEventUnitChipNames()(unit.unitId)
  const { view, relicOf } = useUnitTileSettings()
  // The name shows where the place wants it and the player does; the portrait shows unless the
  // name stands in for it, so a chip is never left without either.
  const nameShown = showName && view.name
  const portraitShown = view.portrait || !nameShown
  const [detailsOpen, setDetailsOpen] = useState(false)
  const anchorRef = useRef<HTMLElement>(null)
  // Escape closes the panel and returns focus to the chip (the panel is anchored, not triggered,
  // so the popover can't restore it); an outside click leaves focus where the user clicked.
  const refocusOnClose = useRef(false)
  useEffect(() => {
    if (detailsOpen || !refocusOnClose.current) return
    refocusOnClose.current = false
    anchorRef.current?.focus()
  }, [detailsOpen])
  const longPress = useLongPress({ onLongPress: () => setDetailsOpen(true) })
  const hintId = useId()
  const owned = unit.owned === true
  const locked = unit.owned === false
  const rarity =
    owned && unit.progression ? progressionRarity(unit.progression) : null
  const tinted = owned && view.rankShading && unit.rank !== undefined
  const layout = eventUnitChipLayout({
    fill,
    showName: nameShown,
    card,
    pick,
  })
  const looks = layoutClasses(layout)
  const rankShown = owned && unit.rank && view.rank ? unit.rank : null
  // On a card the rank sits on the portrait's corner, when there is a portrait to sit on.
  const rankOnPortrait =
    rankShown && portraitShown && looks.rankOnPortrait ? rankShown : null
  const tone = tinted
    ? layout.kind === "tile" || layout.kind === "card" || layout.kind === "pick"
      ? tileRankTone(unit.rank)
      : chipRankTone(unit.rank)
    : undefined
  const relic =
    owned && view.relic && unit.equipmentIds
      ? relicOf(unit.equipmentIds)
      : undefined
  const supportTraits = view.supportTraits ? (unit.supportTraits ?? []) : []
  const abilitiesShown = view.activeAbility || view.passiveAbility
  const traitLabels = (unit.supportTraits ?? []).map((trait) =>
    t(`traits:${trait}`, { defaultValue: trait })
  )
  const baseLabel = owned
    ? [
        names.longName,
        rarity ? t(`progression:rarities.${rarity}`) : undefined,
        unit.rank ? t(`progression:ranks.${unit.rank}`) : undefined,
        t("common:unitTile.characterAbilities", {
          first: unit.activeLevel,
          second: unit.passiveLevel,
        }),
      ]
        .filter(Boolean)
        .join(", ")
    : locked
      ? `${names.longName}, ${t("common:unitTile.notOwned")}`
      : names.longName
  const label = [baseLabel, ...traitLabels].join(", ")

  const chip = (
    <span
      aria-label={label}
      className={cn(
        "grid min-w-0 grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center rounded-md border text-left text-foreground",
        looks.root,
        // A named chip keeps room for a short name; a nameless one (the picker) is as wide as its parts.
        fill || card || pick
          ? "w-full"
          : cn("max-w-40", nameShown && "min-w-24"),
        locked ? "border-transparent bg-muted/40" : "border-border bg-card",
        className
      )}
      data-layout={layout.kind}
      data-owned={
        unit.owned === undefined ? undefined : owned ? "true" : "false"
      }
      data-rank={unit.rank}
      data-shaded={tinted ? "true" : undefined}
      data-testid="event-board-unit"
      data-unit-id={unit.unitId}
      role="img"
      style={tone}
    >
      {nameShown ? (
        <span
          aria-hidden="true"
          className={cn(
            "min-w-0 truncate text-sm/4 font-semibold [grid-area:name]",
            looks.name,
            locked && "text-muted-foreground"
          )}
          data-testid="event-board-unit-name"
        >
          {names.displayName}
        </span>
      ) : null}
      <span aria-hidden="true" className="contents">
        {portraitShown ? (
          <span
            className={cn(
              "relative shrink-0 [grid-area:portrait]",
              looks.portraitBox
            )}
          >
            <span
              className={cn(
                "block overflow-hidden rounded-full bg-portrait",
                looks.portrait,
                locked && "opacity-60 grayscale"
              )}
            >
              <EntityIcon
                alt=""
                className="size-full object-cover"
                src={characterIcon(unit.unitId as UnitId)}
              />
            </span>
            <span className={looks.badgeRow ?? "contents"}>
              {rarity && view.rarity ? (
                <RarityBadge
                  className={cn(!looks.badgeRow && "absolute", looks.badge)}
                  rarity={rarity}
                  size={looks.badgeSize}
                />
              ) : null}
              {rankOnPortrait ? (
                <EntityIcon
                  alt=""
                  size={looks.rankSize}
                  className={cn(
                    "max-w-none drop-shadow-[0_0_1px_rgb(0_0_0/0.6)]",
                    !looks.badgeRow && "absolute",
                    looks.rankOnPortrait
                  )}
                  src={rankIcon(rankOnPortrait)}
                />
              ) : null}
            </span>
          </span>
        ) : rarity && view.rarity ? (
          // Without the portrait the badge takes its place, at the size it has beside text.
          <RarityBadge
            className={cn("[grid-area:portrait]", looks.portraitBox)}
            rarity={rarity}
            size="icon"
          />
        ) : null}
        {rankShown && !rankOnPortrait ? (
          <EntityIcon
            alt=""
            size={looks.rankSize}
            className={cn(
              "shrink-0 drop-shadow-[0_0_1px_rgb(0_0_0/0.6)] [grid-area:rank]",
              looks.rank
            )}
            src={rankIcon(rankShown)}
          />
        ) : null}
        {owned && abilitiesShown ? (
          <span
            className={cn(
              "flex min-w-0 flex-col text-xs/3.5 font-bold whitespace-nowrap tabular-nums [grid-area:abilities]",
              looks.abilities
            )}
            data-testid="event-board-unit-abilities"
          >
            {/* Light, smaller letters set the numbers apart, so "A55 P60" doesn't read as one block. */}
            {view.activeAbility ? (
              <span>
                <span className="text-xs font-medium">A</span>
                {unit.activeLevel}
              </span>
            ) : null}
            {view.passiveAbility ? (
              <span>
                <span className="text-xs font-medium">P</span>
                {unit.passiveLevel}
              </span>
            ) : null}
          </span>
        ) : locked ? (
          <span className="min-w-0 truncate text-xs/3.5 text-muted-foreground [grid-area:abilities]">
            {t("legendaryEvents:eventBoard.locked")}
          </span>
        ) : null}
        {supportTraits.length > 0 || relic ? (
          <span className={cn("gap-0.5 [grid-area:traits]", looks.traits)}>
            {supportTraits.map((trait) => (
              <EntityIcon
                alt=""
                size="icon"
                className="shrink-0"
                data-testid="event-board-unit-trait"
                data-trait={trait}
                key={trait}
                src={traitIcon(trait)}
              />
            ))}
            {relic ? (
              <span data-relic={relic.id} data-testid="event-board-unit-relic">
                <ItemIcon item={{ ...relic, isRelic: true }} size="icon" />
              </span>
            ) : null}
          </span>
        ) : null}
      </span>
    </span>
  )
  // Only a chip filling a column or a card's cell is a container query's subject: a chip sizing to
  // its content has no width of its own to query, so it picks its layout by the name alone.
  const sized =
    layout.kind === "tile" ||
    layout.kind === "pick" ||
    layout.kind === "card" ? (
      <span className="@container block w-full min-w-0">{chip}</span>
    ) : (
      chip
    )

  // `-webkit-touch-callout` has no Tailwind utility: it keeps iOS from opening its own long-press
  // callout over ours.
  const pressStyle = { WebkitTouchCallout: "none" } as CSSProperties
  const trigger = action ? (
    <Pressable
      variant="art"
      {...longPress}
      aria-describedby={hintId}
      className={cn(
        "relative block rounded-sm select-none hover:brightness-110",
        fill ? "w-full" : "w-auto"
      )}
      data-testid={action.testId}
      onClick={action.onActivate}
      ref={anchorRef as RefObject<HTMLButtonElement>}
      style={pressStyle}
      tabIndex={action.tabIndex}
    >
      {sized}
      <span hidden id={hintId}>
        {action.hint}
      </span>
    </Pressable>
  ) : focusable ? (
    // Its only action is the details: a click or Enter opens the panel a long-press opens.
    <Pressable
      {...longPress}
      aria-expanded={detailsOpen}
      aria-haspopup="dialog"
      className={cn(
        "relative flex min-w-0 rounded-md select-none",
        // A 48px hit area for touch on the ~48px chip, reaching into the gap between rows.
        "pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-1",
        (fill || card) && "w-full"
      )}
      onClick={() => setDetailsOpen(true)}
      ref={anchorRef as RefObject<HTMLButtonElement>}
      style={pressStyle}
    >
      {sized}
    </Pressable>
  ) : (
    <span
      {...longPress}
      className={cn("flex min-w-0 select-none", fill && "w-full")}
      ref={anchorRef}
      style={pressStyle}
    >
      {sized}
    </span>
  )
  const details = <EventUnitChipDetails longName={names.longName} unit={unit} />

  // The long-press panel mounts only while open, anchored on the chip by ref: the Event board
  // holds hundreds of chips, and a Popover root per chip measurably slowed its render.
  return (
    <>
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild disableTouchToggle>
          {trigger}
        </TooltipTrigger>
        <TooltipContent className="flex-col items-start">
          {details}
        </TooltipContent>
      </Tooltip>
      {detailsOpen ? (
        <Popover onOpenChange={setDetailsOpen} open>
          <PopoverAnchor virtualRef={anchorRef} />
          <PopoverContent
            onEscapeKeyDown={() => {
              refocusOnClose.current = true
            }}
          >
            <EventUnitChipDetails
              footer={<EventUnitChipLibraryLink unitId={unit.unitId} />}
              longName={names.longName}
              unit={unit}
            />
          </PopoverContent>
        </Popover>
      ) : null}
    </>
  )
}
