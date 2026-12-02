import { useState } from "react"
import { useTranslation } from "react-i18next"
import {
  characterIcon,
  damageTypeIcon,
  statIcon,
} from "@workspace/game-catalog"
import type { EquipmentStorageModel } from "@workspace/game-catalog"
import { progressionRarity } from "@workspace/game-domain"
import type { UnitId } from "@workspace/game-domain"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"

import { ItemIcon, useItemName } from "@/shared/equipment"
import { useNumberFormat } from "@/shared/lib"
import { toById, useCatalogDataset } from "@/shared/local-data"
import { EntityIcon, HintTrigger, HowToRead, TruncatedText } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"
import { UnitPortrait } from "@/entities/unit"

import type { HeroRaidDamage } from "../../../model/guild-raids/damage/hero-raid-damage"
import type {
  LiveRaidSeason,
  RaidTarget,
} from "../../../model/guild-raids/damage/raid-targets"
import { useGuildRaidDamage } from "../../../model/guild-raids/damage/use-guild-raid-damage"
import { useGuildRaidCatalog } from "../../../model/guild-raids/use-guild-raid-catalog"

/** Heroes listed before "Show all". */
const TOP_COUNT = 10

const WARNING_BADGE = "bg-warning text-warning-foreground"

function percent(value: number): number {
  return Math.round(value * 100)
}

function DefenceStrip({ target }: { target: RaidTarget }) {
  const { t } = useTranslation("dailies")
  const number = useNumberFormat()
  const { defence } = target

  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"
      data-testid="guild-raid-damage-defence"
    >
      <span className="flex items-center gap-1.5">
        <EntityIcon alt="" size="icon" src={statIcon("armour")} />
        <span className="font-medium text-foreground">
          {target.baseArmour === undefined
            ? t("guildRaids.damage.armour", {
                value: number.format(defence.armour),
              })
            : t("guildRaids.damage.armourLowered", {
                value: number.format(defence.armour),
                base: number.format(target.baseArmour),
              })}
        </span>
      </span>
      <span className="flex items-center gap-1.5">
        <EntityIcon alt="" size="icon" src={statIcon("block")} />
        <span className="font-medium text-foreground">
          {defence.blockChance > 0 && defence.blockDamage > 0
            ? t("guildRaids.damage.block", {
                chance: defence.blockChance,
                damage: number.format(defence.blockDamage),
              })
            : t("guildRaids.damage.noBlock")}
        </span>
      </span>
    </div>
  )
}

function DamageNotes({
  row,
  itemsById,
}: {
  row: HeroRaidDamage
  itemsById: ReadonlyMap<string, EquipmentStorageModel> | undefined
}) {
  const { t } = useTranslation("dailies")
  const itemName = useItemName()
  const blockLoss = percent(row.blockLoss)
  const swapTo = row.swap && itemsById?.get(row.swap.toItemId)
  const swapFrom = row.swap && itemsById?.get(row.swap.fromItemId)

  if (row.armour === "clear" && blockLoss < 1 && !row.swap) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {row.armour === "clear" ? null : (
        <HintTrigger
          hint={t(`guildRaids.damage.notes.${row.armour}Hint`)}
          label={t(`guildRaids.damage.notes.${row.armour}`)}
        >
          <Badge className={WARNING_BADGE} variant="secondary">
            {t(`guildRaids.damage.notes.${row.armour}`)}
          </Badge>
        </HintTrigger>
      )}
      {blockLoss >= 1 ? (
        <HintTrigger
          hint={t("guildRaids.damage.notes.blockLossHint", {
            percent: blockLoss,
          })}
          label={t("guildRaids.damage.notes.blockLoss", { percent: blockLoss })}
        >
          <Badge variant="secondary">
            {t("guildRaids.damage.notes.blockLoss", { percent: blockLoss })}
          </Badge>
        </HintTrigger>
      ) : null}
      {row.swap && swapTo ? (
        <HintTrigger
          hint={t("guildRaids.damage.notes.swapHint", {
            from: swapFrom ? itemName(swapFrom) : row.swap.fromItemId,
            to: itemName(swapTo),
            level: row.swap.level,
            percent: percent(row.swap.gain),
          })}
          label={t("guildRaids.damage.notes.swap", {
            item: itemName(swapTo),
            percent: percent(row.swap.gain),
          })}
        >
          <span
            className="flex items-center gap-1.5 text-xs font-medium"
            data-testid="guild-raid-damage-swap"
          >
            <ItemIcon item={swapTo} size="icon-md" />
            {t("guildRaids.damage.notes.swap", {
              item: itemName(swapTo),
              percent: percent(row.swap.gain),
            })}
          </span>
        </HintTrigger>
      ) : null}
    </div>
  )
}

function DamageRow({
  row,
  rank,
  itemsById,
}: {
  row: HeroRaidDamage
  rank: number
  itemsById: ReadonlyMap<string, EquipmentStorageModel> | undefined
}) {
  const { t } = useTranslation(["dailies", "damageTypes"])
  const number = useNumberFormat()
  const unitName = useUnitName()

  return (
    <li
      className="flex items-start gap-3 py-2"
      data-character-id={row.characterId}
      data-testid="guild-raid-damage-row"
    >
      <span className="w-6 shrink-0 pt-2.5 text-right text-xs text-muted-foreground tabular-nums">
        {rank}
      </span>
      <UnitPortrait
        rarity={progressionRarity(row.progression)}
        size="portrait-sm"
        src={characterIcon(row.characterId as UnitId) ?? ""}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 text-sm font-medium">
            <TruncatedText>
              {unitName("Character", row.characterId)}
            </TruncatedText>
          </span>
          <span
            className="shrink-0 text-sm font-semibold tabular-nums"
            data-testid="guild-raid-damage-value"
          >
            {number.format(Math.round(row.expected))}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <EntityIcon
            alt=""
            size="icon"
            src={damageTypeIcon(row.attack.damageType)}
          />
          <span>
            {t(`dailies:guildRaids.damage.attack.${row.attack.kind}`, {
              damageType: t(`damageTypes:${row.attack.damageType}`, {
                defaultValue: row.attack.damageType,
              }),
              count: row.attack.hits,
            })}
          </span>
        </div>
        <DamageNotes itemsById={itemsById} row={row} />
      </div>
    </li>
  )
}

/**
 * Guild Raids: each synced hero's expected damage per normal attack against the live boss or one of
 * its primes, with the target's armour and block, which heroes sit at the armour breakpoint, what
 * the target's blocks take and a crit item that would hit this target harder.
 */
export function GuildRaidDamageRegion({
  liveSeason,
}: {
  liveSeason: LiveRaidSeason | null
}) {
  const { t } = useTranslation("dailies")
  const [targetKey, setTargetKey] = useState("boss")
  const [showAll, setShowAll] = useState(false)
  const view = useGuildRaidDamage(liveSeason, targetKey)
  const catalog = useGuildRaidCatalog()
  const itemsRead = useCatalogDataset("equipment", toById)
  const itemsById = itemsRead.status === "ready" ? itemsRead.data : undefined

  if (view.status === "loading") {
    return (
      <Skeleton
        className="h-40 w-full"
        data-testid="guild-raid-damage-loading"
      />
    )
  }
  if (view.status === "failed") {
    return (
      <Alert data-testid="guild-raid-damage-failed" variant="destructive">
        <AlertTitle>{t("guildRaids.loadError.title")}</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          <Button onClick={view.retry} size="sm" variant="outline">
            {t("guildRaids.loadError.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  const title = (
    <h2 className="text-sm font-medium" data-testid="guild-raid-damage-title">
      {t("guildRaids.damage.title")}
    </h2>
  )

  if (view.status === "unavailable" || view.status === "notSynced") {
    return (
      <section className="flex flex-col gap-2" data-testid="guild-raid-damage">
        {title}
        <p
          className="text-sm text-muted-foreground"
          data-testid={`guild-raid-damage-${view.status}`}
        >
          {t(`guildRaids.damage.${view.status}`)}
        </p>
      </section>
    )
  }

  const { targets, target, rows } = view
  const shown = showAll ? rows : rows.slice(0, TOP_COUNT)

  return (
    <section className="flex flex-col gap-3" data-testid="guild-raid-damage">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {title}
        {targets.length > 1 ? (
          <ToggleGroup
            aria-label={t("guildRaids.damage.target")}
            data-testid="guild-raid-damage-target"
            onValueChange={(value) => {
              // Radix emits "" when the pressed item is pressed again; keep one selected.
              if (value) setTargetKey(value)
            }}
            spacing={0}
            type="single"
            value={target.key}
            variant="outline"
          >
            {targets.map((candidate) => (
              <ToggleGroupItem
                className="px-3"
                data-testid={`guild-raid-damage-target-${candidate.key}`}
                key={candidate.key}
                size="sm"
                value={candidate.key}
              >
                {candidate.kind === "boss"
                  ? t("guildRaids.damage.boss")
                  : catalog.resolveName(candidate.unitSetId)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : null}
      </div>
      <DefenceStrip target={target} />
      {rows.length === 0 ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="guild-raid-damage-empty"
        >
          {t("guildRaids.damage.notSynced")}
        </p>
      ) : (
        <ul
          className="flex flex-col divide-y"
          data-testid="guild-raid-damage-list"
        >
          {shown.map((row, index) => (
            <DamageRow
              itemsById={itemsById}
              key={row.characterId}
              rank={index + 1}
              row={row}
            />
          ))}
        </ul>
      )}
      {rows.length > TOP_COUNT ? (
        <Button
          className="self-start"
          data-testid="guild-raid-damage-show-all"
          onClick={() => setShowAll((value) => !value)}
          size="sm"
          variant="outline"
        >
          {showAll
            ? t("guildRaids.damage.showFewer")
            : t("guildRaids.damage.showAll", { count: rows.length })}
        </Button>
      ) : null}
      <HowToRead
        data-testid="guild-raid-damage-how"
        summary={t("guildRaids.damage.how.summary")}
      >
        <div className="flex flex-col gap-2">
          <p>{t("guildRaids.damage.how.scope")}</p>
          <p>{t("guildRaids.damage.how.hits")}</p>
          <p>{t("guildRaids.damage.how.chain")}</p>
          <p>{t("guildRaids.damage.how.swap")}</p>
        </div>
      </HowToRead>
    </section>
  )
}
