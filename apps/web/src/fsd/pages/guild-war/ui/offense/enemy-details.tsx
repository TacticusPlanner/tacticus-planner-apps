import { useTranslation } from "react-i18next"
import { Info, Shield, ShieldHalf, Skull, X } from "lucide-react"
import type { ReactNode } from "react"
import {
  characterIcon,
  guildWarBuffIcon,
  mowIcon,
  rankIcon,
  rarityIcon,
} from "@workspace/game-catalog"
import { groupByFaction } from "@workspace/game-domain"
import type { FactionId, Rarity, UnitId } from "@workspace/game-domain"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import type { PickerUnit } from "@/features/team-editor"
import { EntityIcon, HintTrigger, UnitCombobox } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import type { GridCell } from "../../lib/battlefield"
import type { GuildWarSeason } from "../../lib/season"
import {
  MAX_ENEMY_CHARACTERS,
  MAX_ENEMY_HEALTH,
  enemyRanks,
  enemyRarities,
  enemyUnit,
  setBuffCount,
  toggleBuff,
  withHealth,
} from "../../model/enemy-draft"
import type { EnemyDraft } from "../../model/enemy-draft"
import type { GuildWarEnemyState, GuildWarEnemyUnit } from "../../model/types"
import { useGuildWarNames } from "../../model/use-guild-war-names"
import { buffCopies, zoneBuffOptions } from "../../model/zone-buffs"
import { useOverlayContainer } from "../use-overlay-container"
import { MapPicker } from "./map-picker"
import { useLinkWarMap } from "@/entities/guild-war/war"
import { useGuildWarContext } from "../../model/guild-war-context"
import { warBoardId } from "../../model/link-war"

const ANY = "any"

/** A select whose first choice ("Not noted") clears it. */
function OptionalSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  noneLabel,
  testId,
}: {
  label: string
  value: T | null
  options: readonly { value: T; label: string; icon?: ReactNode }[]
  onChange: (value: T | null) => void
  noneLabel: string
  testId: string
}) {
  const {
    setTrigger,
    container: overlayContainer,
    onOpenChange: onOverlayOpenChange,
  } = useOverlayContainer()
  return (
    <Select
      onOpenChange={onOverlayOpenChange}
      onValueChange={(next) =>
        onChange(options.find((option) => option.value === next)?.value ?? null)
      }
      value={value ?? ANY}
    >
      <SelectTrigger
        aria-label={label}
        className="w-full"
        data-testid={testId}
        ref={setTrigger}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent container={overlayContainer} position="popper">
        <SelectItem value={ANY}>{noneLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.icon}
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** How an enemy character ended the fight, each with its icon, in the order offered. */
const STATE_ICONS: Record<GuildWarEnemyState, ReactNode> = {
  killed: <Skull aria-hidden="true" className="text-destructive" />,
  damaged: <ShieldHalf aria-hidden="true" />,
  untouched: <Shield aria-hidden="true" />,
  killedEarlier: <Skull aria-hidden="true" className="text-muted-foreground" />,
}
const STATES = ["killed", "damaged", "untouched", "killedEarlier"] as const

/** A typed Health value: a whole number, or null when the field is empty. */
function healthValue(text: string): number | null {
  if (text.trim() === "") return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

/** An enemy unit's Health as the result screen showed it: what it was left on, of its most. */
function HealthFields({
  unit,
  name,
  onChange,
}: {
  unit: GuildWarEnemyUnit
  name: string
  onChange: (unit: GuildWarEnemyUnit) => void
}) {
  const { t } = useTranslation("guildWar")
  return (
    <div className="order-last col-span-3 flex items-center gap-2 @lg:col-span-full">
      <span className="text-xs text-muted-foreground">{t("enemy.health")}</span>
      <Input
        aria-label={t("enemy.healthLeft", { name })}
        className="w-24 tabular-nums"
        data-testid="guild-war-enemy-health-left"
        inputMode="numeric"
        max={MAX_ENEMY_HEALTH}
        min={0}
        onChange={(event) =>
          onChange(
            withHealth(unit, healthValue(event.target.value), unit.healthMax)
          )
        }
        placeholder={t("enemy.healthLeftPlaceholder")}
        type="number"
        value={unit.healthLeft ?? ""}
      />
      <span aria-hidden="true" className="text-muted-foreground">
        /
      </span>
      <Input
        aria-label={t("enemy.healthMax", { name })}
        className="w-24 tabular-nums"
        data-testid="guild-war-enemy-health-max"
        inputMode="numeric"
        max={MAX_ENEMY_HEALTH}
        min={1}
        onChange={(event) =>
          onChange(
            withHealth(unit, unit.healthLeft, healthValue(event.target.value))
          )
        }
        placeholder={t("enemy.healthMaxPlaceholder")}
        type="number"
        value={unit.healthMax ?? ""}
      />
    </div>
  )
}

/** One enemy unit: who, its rarity and rank when noted (none above the defenders' cap, nor a rank
 *  above its rarity's), (a character only: a Machine of War is never killed) how it ended the
 *  fight, and the Health it was left on. */
function EnemyUnitRow({
  unit,
  kind,
  cap,
  onChange,
  onRemove,
}: {
  unit: GuildWarEnemyUnit
  kind: "character" | "mow"
  cap: Rarity | undefined
  onChange: (unit: GuildWarEnemyUnit) => void
  onRemove: () => void
}) {
  const { t } = useTranslation(["guildWar", "progression"])
  const unitName = useUnitName()
  const name = unitName(kind === "mow" ? "Mow" : "Character", unit.unitId)
  const id = unit.unitId as UnitId
  return (
    <li
      aria-label={name}
      className="grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-lg border p-2 @lg:grid-cols-[auto_minmax(0,1fr)_repeat(3,minmax(0,9rem))_auto]"
      data-testid="guild-war-enemy-unit"
    >
      <EntityIcon
        alt=""
        size="portrait-sm"
        src={kind === "mow" ? mowIcon(id) : characterIcon(id)}
      />
      <span className="min-w-0 truncate text-sm font-medium">{name}</span>
      <IconButton
        className="@lg:order-last"
        label={t("enemy.remove", { name })}
        onClick={onRemove}
        size="icon-sm"
        variant="ghost"
      >
        <X />
      </IconButton>
      <div className="col-span-3 grid grid-cols-3 gap-2 @lg:col-span-3">
        <OptionalSelect
          label={t("enemy.rarity", { name })}
          noneLabel={t("enemy.rarityAny")}
          onChange={(rarity) => {
            // A lower rarity brings the rank down to what it allows.
            const ranks = enemyRanks(cap, rarity)
            const rank =
              unit.rank && ranks.every((entry) => !(entry === unit.rank))
                ? (ranks.at(-1) ?? null)
                : unit.rank
            onChange({ ...unit, rarity, rank })
          }}
          options={enemyRarities(cap).map((rarity) => ({
            value: rarity,
            label: t(`progression:rarities.${rarity}`),
            icon: <EntityIcon alt="" size="icon" src={rarityIcon(rarity)} />,
          }))}
          testId="guild-war-enemy-rarity"
          value={unit.rarity}
        />
        {kind === "character" ? (
          <OptionalSelect
            label={t("enemy.rank", { name })}
            noneLabel={t("enemy.rankAny")}
            onChange={(rank) => onChange({ ...unit, rank })}
            options={enemyRanks(cap, unit.rarity).map((rank) => ({
              value: rank,
              label: t(`progression:ranks.${rank}`),
              icon: <EntityIcon alt="" size="icon" src={rankIcon(rank)} />,
            }))}
            testId="guild-war-enemy-rank"
            value={unit.rank}
          />
        ) : null}
        {kind === "character" ? (
          <OptionalSelect
            label={t("enemy.state", { name })}
            noneLabel={t("enemy.stateAny")}
            onChange={(state) => onChange({ ...unit, state })}
            options={STATES.map((state) => ({
              value: state,
              label: t(`enemy.states.${state}`),
              icon: STATE_ICONS[state],
            }))}
            testId="guild-war-enemy-state"
            value={unit.state}
          />
        ) : null}
      </div>
      <HealthFields name={name} onChange={onChange} unit={unit} />
    </li>
  )
}

/**
 * The optional enemy details of an attack: the enemy lineup (any catalog character and MoW, each
 * with rarity, rank and whether it was killed or left damaged), the zone buffs that were active (only
 * those that can be active in the zone attacked) and the map, picked by its board picture.
 */
export function EnemyDetails({
  value,
  onChange,
  units,
  season,
  defenderRarity,
  zoneId,
  cell = null,
}: {
  value: EnemyDraft
  onChange: (value: EnemyDraft) => void
  units: readonly PickerUnit[]
  season: GuildWarSeason | undefined
  /** The rarity the defenders were capped at: what an added enemy starts at. */
  defenderRarity: Rarity | undefined
  /** The zone attacked: which buffs can be active there (`zoneBuffOptions`). */
  zoneId: string | null
  /** The battlefield cell attacked, which tells copies of a zone apart (`warBoardId`). */
  cell?: GridCell | null
}) {
  const { t } = useTranslation(["guildWar", "factions"])
  const { buffName, buffDescription } = useGuildWarNames()
  const factionName = (id: string) => t(`factions:${id}`, { defaultValue: id })
  const groupsOf = (kind: PickerUnit["kind"], taken: readonly string[]) =>
    groupByFaction(
      units
        .filter((unit) => unit.kind === kind && !taken.includes(unit.id))
        .map((unit) => ({
          id: unit.id as UnitId,
          name: unit.name,
          faction: unit.faction as FactionId,
        })),
      factionName
    )
  const buffs = zoneBuffOptions(
    season,
    zoneId,
    value.buffs.map((buff) => buff.id)
  )
  const takenCharacters = value.characters.map((unit) => unit.unitId)
  const { war } = useGuildWarContext()
  const warBoard = warBoardId(useLinkWarMap(), war, season, zoneId, cell)
  // Only a board of the season's pool can be picked and saved.
  const thisWarBoard =
    warBoard && season?.maps.some((map) => map.boardId === warBoard)
      ? warBoard
      : null
  const characterGroups = groupsOf("character", takenCharacters)
  const mowGroups = groupsOf("mow", [])

  const setCharacter = (index: number, unit: GuildWarEnemyUnit) =>
    onChange({
      ...value,
      characters: value.characters.map((entry, at) =>
        at === index ? unit : entry
      ),
    })

  return (
    <div className="flex flex-col gap-4" data-testid="guild-war-enemy">
      <div className="flex flex-col gap-2">
        <Label className="text-sm text-muted-foreground">
          {t("enemy.characters")}
        </Label>
        {value.characters.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {value.characters.map((unit, index) => (
              <EnemyUnitRow
                cap={defenderRarity}
                key={unit.unitId}
                kind="character"
                onChange={(next) => setCharacter(index, next)}
                onRemove={() =>
                  onChange({
                    ...value,
                    characters: value.characters.filter(
                      (_, at) => at !== index
                    ),
                  })
                }
                unit={unit}
              />
            ))}
          </ul>
        ) : null}
        {value.characters.length < MAX_ENEMY_CHARACTERS ? (
          <UnitCombobox
            emptyText={t("enemy.noUnit")}
            groups={characterGroups}
            onChange={(id) =>
              onChange({
                ...value,
                characters: [
                  ...value.characters,
                  enemyUnit(id, "character", defenderRarity),
                ],
              })
            }
            placeholder={t("enemy.addCharacter")}
          />
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label className="text-sm text-muted-foreground">
          {t("enemy.mow")}
        </Label>
        {value.mow ? (
          <ul>
            <EnemyUnitRow
              cap={defenderRarity}
              kind="mow"
              onChange={(mow) => onChange({ ...value, mow })}
              onRemove={() => onChange({ ...value, mow: null })}
              unit={value.mow}
            />
          </ul>
        ) : (
          <UnitCombobox
            emptyText={t("enemy.noUnit")}
            groups={mowGroups}
            icon={mowIcon}
            onChange={(id) =>
              onChange({ ...value, mow: enemyUnit(id, "mow", defenderRarity) })
            }
            placeholder={t("enemy.addMow")}
          />
        )}
      </div>
      {season && buffs.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm text-muted-foreground">
            {t("enemy.buffs")}
          </legend>
          <div className="grid gap-2 @md:grid-cols-2">
            {buffs.map((buff) => {
              const ticked = value.buffs.find((entry) => entry.id === buff.id)
              const copies = buffCopies(season, buff.id)
              const description = buffDescription(
                season,
                buff.id,
                defenderRarity,
                ticked && copies > 1 ? ticked.count : undefined
              )
              return (
                <div className="flex items-center gap-2" key={buff.id}>
                  <Label className="flex min-w-0 items-center gap-2 text-sm font-normal">
                    <Checkbox
                      checked={ticked !== undefined}
                      data-testid={`guild-war-buff-${buff.id}`}
                      onCheckedChange={(next) =>
                        onChange({
                          ...value,
                          buffs: toggleBuff(
                            value.buffs,
                            buff.id,
                            next === true
                          ),
                        })
                      }
                    />
                    <EntityIcon
                      alt=""
                      size="icon"
                      src={guildWarBuffIcon(buff.id)}
                    />
                    {buffName(buff.id)}
                  </Label>
                  {/* Outside the label, so tapping it shows the text instead of ticking the box. */}
                  {description ? (
                    <HintTrigger
                      className="text-muted-foreground"
                      hint={description}
                      label={t("enemy.buffInfo", { name: buffName(buff.id) })}
                    >
                      <Info aria-hidden="true" className="size-icon-sm" />
                    </HintTrigger>
                  ) : null}
                  {/* A buff more than one zone gives stacks: how many gave it. */}
                  {ticked && copies > 1 ? (
                    <ToggleGroup
                      aria-label={t("enemy.buffCount", {
                        name: buffName(buff.id),
                      })}
                      className="ml-auto"
                      data-testid={`guild-war-buff-count-${buff.id}`}
                      onValueChange={(next) => {
                        if (next) {
                          onChange({
                            ...value,
                            buffs: setBuffCount(
                              value.buffs,
                              buff.id,
                              Number(next)
                            ),
                          })
                        }
                      }}
                      size="sm"
                      type="single"
                      value={String(ticked.count)}
                      variant="outline"
                    >
                      {Array.from(
                        { length: copies },
                        (_, index) => index + 1
                      ).map((count) => (
                        <ToggleGroupItem key={count} value={String(count)}>
                          {t("enemy.buffTimes", { count })}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  ) : null}
                </div>
              )
            })}
          </div>
        </fieldset>
      ) : null}
      {season && season.maps.length > 0 ? (
        <div className="flex flex-col gap-2">
          <Label className="text-sm text-muted-foreground">
            {t("enemy.map")}
          </Label>
          {thisWarBoard && value.boardId !== thisWarBoard ? (
            <Button
              className="self-start"
              data-testid="guild-war-use-war-board"
              onClick={() => onChange({ ...value, boardId: thisWarBoard })}
              variant="outline"
            >
              {t("auto.useWarMap")}
            </Button>
          ) : null}
          <MapPicker
            enemies={takenCharacters}
            onChange={(boardId) => onChange({ ...value, boardId })}
            season={season}
            value={value.boardId}
            warBoardId={thisWarBoard}
          />
        </div>
      ) : null}
    </div>
  )
}
