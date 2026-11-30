import { useId, useRef, useState } from "react"
import type { ComponentProps } from "react"
import { useTranslation } from "react-i18next"
import { Check, Pencil } from "lucide-react"
import {
  guildWarBuffIcon,
  guildWarZoneIcon,
  rarityIcon,
} from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { EntityIcon, ToolbarField } from "@/shared/ui"

import { cellForZone } from "../../lib/battlefield"
import type { GridCell } from "../../lib/battlefield"
import { zonesByTier } from "../../lib/season"
import type { GuildWarSeason } from "../../lib/season"
import type { ZoneRarity } from "../../model/attack-target"
import type { GuildWarAttack } from "../../model/types"
import { useGuildWarNames } from "../../model/use-guild-war-names"
import { LocationField } from "./battlefield-grid"
import { useCellLabel } from "./use-cell-label"

/** A zone picker's options: zone kinds grouped by their tier at the war's level, each with its
 *  picture and buff. */
export function ZoneOptions({
  season,
  battlefieldLevel,
  container,
}: {
  season: GuildWarSeason | undefined
  battlefieldLevel: number
  /** The dialog or sheet the select opens in (see `useOverlayContainer`). */
  container?: HTMLElement
}) {
  const { zoneName, tierName, buffName } = useGuildWarNames()
  const groups = season ? zonesByTier(season, battlefieldLevel) : []
  return (
    <SelectContent container={container} position="popper">
      {groups.map((group) => (
        <SelectGroup key={group.tierId}>
          <SelectLabel>{tierName(group.tierId)}</SelectLabel>
          {group.zones.map((zone) => (
            <SelectItem key={zone.id} value={zone.id}>
              <EntityIcon
                alt=""
                className="object-contain"
                size="icon"
                src={guildWarZoneIcon(zone.visualId)}
              />
              {zoneName(season, zone.id)}
              {zone.buffId ? (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <EntityIcon
                    alt=""
                    size="icon"
                    src={guildWarBuffIcon(zone.buffId)}
                  />
                  {buffName(zone.buffId)}
                </span>
              ) : null}
            </SelectItem>
          ))}
        </SelectGroup>
      ))}
    </SelectContent>
  )
}

/** A defenders' rarity picker's options: the zone's caps, highest first, each with its icon. */
function RarityOptions({ rarities }: { rarities: readonly ZoneRarity[] }) {
  const { t } = useTranslation("progression")
  return (
    <SelectContent position="popper">
      <SelectGroup>
        {rarities.map((entry) => (
          <SelectItem key={entry.rarity} value={entry.rarity}>
            <EntityIcon alt="" size="icon" src={rarityIcon(entry.rarity)} />
            {t(`rarities.${entry.rarity}`)}
          </SelectItem>
        ))}
      </SelectGroup>
    </SelectContent>
  )
}

/**
 * The Offense toolbar's Find slot: the battlefield level, the zone with its location on the
 * battlefield (optional) and the defenders' rarity the page attacks at. The level and zone are
 * picked once per war; the rarity follows from them. They cap the units the page shows and are what
 * Won, Lost and Log with details log at.
 */
export function PageTargetFields({
  season,
  levels,
  level,
  onLevelChange,
  levelDisabled,
  battlefieldLevel,
  zoneId,
  cell,
  onZoneChange,
  attacks,
  rarities,
  rarity,
  onRarityChange,
}: {
  season: GuildWarSeason | undefined
  /** The levels offered (played levels, and a stored level 0 so it still shows). */
  levels: readonly number[]
  /** The picked level; undefined until one is picked for this war. */
  level: number | undefined
  onLevelChange: (level: number) => void
  levelDisabled: boolean
  /** The war's level, which groups the zones by tier even before a level is picked. */
  battlefieldLevel: number
  zoneId: string | null
  /** Where on the battlefield the zone is, when picked. */
  cell: GridCell | null
  onZoneChange: (zoneId: string, cell: GridCell | null) => void
  /** The war's attacks, for the cells they were logged in. */
  attacks: readonly GuildWarAttack[]
  rarities: readonly ZoneRarity[]
  rarity: Rarity | undefined
  onRarityChange: (rarity: Rarity) => void
}) {
  const { t } = useTranslation("guildWar")
  const levelLabelId = useId()
  const zoneLabelId = useId()
  const locationLabelId = useId()
  const rarityLabelId = useId()
  return (
    <>
      <ToolbarField
        label={t("target.level")}
        labelId={levelLabelId}
        testId="guild-war-level-field"
      >
        <Select
          disabled={levelDisabled || levels.length === 0}
          onValueChange={(next) => onLevelChange(Number(next))}
          value={level === undefined ? "" : String(level)}
        >
          <SelectTrigger aria-labelledby={levelLabelId} className="min-w-28">
            <SelectValue placeholder={t("target.levelPlaceholder")} />
          </SelectTrigger>
          <SelectContent position="popper">
            {levels.map((entry) => (
              <SelectItem key={entry} value={String(entry)}>
                {t("level", { level: entry })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ToolbarField>
      <ToolbarField
        label={t("target.zone")}
        labelId={zoneLabelId}
        testId="guild-war-zone-field"
      >
        <Select
          disabled={!season}
          onValueChange={(next) =>
            onZoneChange(next, cellForZone(season, next, cell, attacks))
          }
          value={zoneId ?? ""}
        >
          <SelectTrigger aria-labelledby={zoneLabelId} className="min-w-40">
            <SelectValue placeholder={t("target.zonePlaceholder")} />
          </SelectTrigger>
          <ZoneOptions battlefieldLevel={battlefieldLevel} season={season} />
        </Select>
      </ToolbarField>
      <ToolbarField
        label={t("target.location")}
        labelId={locationLabelId}
        testId="guild-war-location-field"
      >
        <LocationField
          attacks={attacks}
          disabled={!season}
          labelId={locationLabelId}
          onChange={(next) => {
            if (zoneId) onZoneChange(zoneId, next)
          }}
          season={season}
          value={cell}
          zoneId={zoneId}
        />
      </ToolbarField>
      <ToolbarField label={t("log.rarity")} labelId={rarityLabelId}>
        <Select
          disabled={rarities.length === 0}
          onValueChange={(next) => {
            const picked = rarities.find((entry) => entry.rarity === next)
            if (picked) onRarityChange(picked.rarity)
          }}
          value={rarity ?? ""}
        >
          <SelectTrigger aria-labelledby={rarityLabelId}>
            <SelectValue placeholder={t("target.rarityPlaceholder")} />
          </SelectTrigger>
          <RarityOptions rarities={rarities} />
        </Select>
      </ToolbarField>
    </>
  )
}

/** The picked level, zone and rarity in one line ("Level 3 · Bunker, row 1 left · Epic"), with
 *  Change. */
function TargetSummary({
  season,
  level,
  zoneId,
  cell,
  rarity,
  onEdit,
  shownRef,
}: {
  season: GuildWarSeason | undefined
  level: number
  zoneId: string
  cell: GridCell | null
  rarity: Rarity
  onEdit: () => void
  /** Called with the summary once it shows (focus returns to its edit button). */
  shownRef: (element: HTMLDivElement | null) => void
}) {
  const { t } = useTranslation(["guildWar", "progression"])
  const cellLabel = useCellLabel()
  return (
    <div
      className="flex min-w-0 flex-1 items-center gap-2"
      data-testid="guild-war-level-field"
      ref={shownRef}
    >
      <p
        className="flex min-w-0 items-center gap-1.5 text-sm/tight font-medium"
        data-testid="guild-war-target-summary"
      >
        <EntityIcon alt="" size="icon" src={rarityIcon(rarity)} />
        {/* Wraps to a second line rather than cut the rarity off beside Log attack. */}
        <span className="min-w-0">
          {[
            t("guildWar:level", { level }),
            cellLabel(season, zoneId, cell),
            t(`progression:rarities.${rarity}`),
          ].join(" · ")}
        </span>
      </p>
      <IconButton label={t("guildWar:target.edit")} onClick={onEdit}>
        <Pencil />
      </IconButton>
    </div>
  )
}

/**
 * `PageTargetFields`, which on phones fold into one summary line once the level, zone and rarity are
 * all picked, so the units start higher up; Change opens the fields again and Done folds them.
 */
export function CollapsibleTargetFields(
  props: ComponentProps<typeof PageTargetFields>
) {
  const { t } = useTranslation("guildWar")
  const isMobile = useIsMobile()
  const [editing, setEditing] = useState(false)
  // Focus follows a switch the player makes (to the first field, or back to the edit button), not
  // the first render.
  const switched = useRef(false)
  const focusOnSwitch = (element: HTMLElement | null) => {
    if (!element || !switched.current) return
    switched.current = false
    element.querySelector<HTMLElement>("button:not(:disabled)")?.focus()
  }
  const switchTo = (next: boolean) => {
    switched.current = true
    setEditing(next)
  }
  const { level, zoneId, rarity } = props
  const complete =
    isMobile && level !== undefined && zoneId !== null && rarity !== undefined
  if (complete && !editing) {
    return (
      <TargetSummary
        level={level}
        onEdit={() => switchTo(true)}
        cell={props.cell}
        rarity={rarity}
        season={props.season}
        shownRef={focusOnSwitch}
        zoneId={zoneId}
      />
    )
  }
  return (
    <div className="contents" ref={focusOnSwitch}>
      <PageTargetFields {...props} />
      {complete ? (
        <Button onClick={() => switchTo(false)} variant="outline">
          <Check data-icon="inline-start" />
          {t("target.done")}
        </Button>
      ) : null}
    </div>
  )
}
