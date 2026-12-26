import { useState } from "react"
import { useTranslation } from "react-i18next"
import { EyeOff, Skull, Swords, TriangleAlert } from "lucide-react"
import {
  characterIcon,
  guildWarBuffIcon,
  guildWarZoneIcon,
  mowIcon,
} from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import type {
  LinkGuildWarMapSide,
  LinkGuildWarMapSlot,
  LinkGuildWarMapZone,
} from "@workspace/link-extractor"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Badge } from "@workspace/ui/components/badge"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

import type { StoredLinkWarMap } from "@/entities/guild-war/war"
import { formatRelativeTime, useNow, useNumberFormat } from "@/shared/lib"
import { EmptyState, EntityIcon, HintTrigger, ListDivider } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import type { GuildWarSeason } from "../../lib/season"
import { useGuildWarNames } from "../../model/use-guild-war-names"
import { frontLineRows, myDefense, zoneProgress } from "../../model/war-map"

type Side = "ours" | "enemy"

/** A zone's kind name ("Bunker"), "Not revealed" for a hidden enemy zone. */
function useZoneLabel(season: GuildWarSeason | undefined) {
  const { t } = useTranslation("guildWar")
  const { zoneName } = useGuildWarNames()
  return (zone: LinkGuildWarMapZone) =>
    zone.zoneType ? zoneName(season, zone.zoneType) : t("map.hidden")
}

/** A defender slot: its number, state, and its units (the dead greyed out). */
function SlotRow({ slot }: { slot: LinkGuildWarMapSlot }) {
  const { t } = useTranslation("guildWar")
  const unitName = useUnitName()
  return (
    <li
      className="flex flex-wrap items-center gap-x-3 gap-y-1"
      data-testid="guild-war-map-slot"
    >
      <span className="w-16 text-xs text-muted-foreground">
        {t("map.slot", { slot: slot.slot + 1 })}
      </span>
      <ul className="flex flex-wrap gap-1">
        {slot.units.map((unit, index) => {
          const name = unitName("Character", unit.unitId)
          const dead = unit.remainingHp === 0
          return (
            <li key={`${unit.unitId}-${index}`}>
              <EntityIcon
                alt={name}
                className={cn(dead && "opacity-50 grayscale")}
                size="portrait-sm"
                src={characterIcon(unit.unitId as UnitId)}
              />
            </li>
          )
        })}
        {slot.mow ? (
          <li>
            <EntityIcon
              alt={unitName("Mow", slot.mow.unitId)}
              size="portrait-sm"
              src={mowIcon(slot.mow.unitId as UnitId)}
            />
          </li>
        ) : null}
      </ul>
      <span className="flex flex-wrap items-center gap-1">
        {slot.defeatedByYou ? (
          <Badge variant="secondary">{t("map.slotBeatenByYou")}</Badge>
        ) : null}
        {slot.defeated && !slot.defeatedByYou ? (
          <Badge variant="outline">{t("map.slotBeaten")}</Badge>
        ) : null}
        {slot.inBattle ? (
          <Badge variant="outline">
            <Swords aria-hidden="true" />
            {t("map.inBattle")}
          </Badge>
        ) : null}
        {slot.attempts > 0 ? (
          <span className="text-xs text-muted-foreground">
            {t("map.attempts", { count: slot.attempts })}
          </span>
        ) : null}
      </span>
    </li>
  )
}

/** One zone's buffs (each with its icon and what it does) and its two defenders' halves, each
 *  under its own label so their slots can be told apart. */
function ZoneDetails({
  zone,
  label,
  season,
}: {
  zone: LinkGuildWarMapZone
  label: string
  season: GuildWarSeason | undefined
}) {
  const { t } = useTranslation("guildWar")
  const { buffName, buffDescription } = useGuildWarNames()
  return (
    <div
      className="flex flex-col gap-2 rounded-lg border p-3"
      data-testid="guild-war-map-zone-details"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h4 className="text-sm font-medium">{label}</h4>
        {zone.buffs.map((buff) => {
          const name =
            buff.count > 1
              ? t("attack.buffTimes", {
                  name: buffName(buff.id),
                  count: buff.count,
                })
              : buffName(buff.id)
          return (
            <HintTrigger
              className="gap-1 text-xs"
              hint={buffDescription(
                season,
                buff.id,
                undefined,
                buff.count > 1 ? buff.count : undefined
              )}
              key={buff.id}
              label={name}
            >
              <EntityIcon alt="" size="icon" src={guildWarBuffIcon(buff.id)} />
              {name}
            </HintTrigger>
          )
        })}
      </div>
      {zone.halves.map((half, index) => (
        <div className="flex flex-col gap-1" key={index}>
          <ListDivider
            addon={
              half.yours ? (
                <Badge variant="secondary">{t("map.yours")}</Badge>
              ) : null
            }
            heading="h5"
            label={t("map.half", { number: index + 1 })}
          />
          <ul className="flex flex-col gap-1.5">
            {half.slots.map((slot) => (
              <SlotRow key={slot.slot} slot={slot} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

/** One guild's front line: a 5 × 3 grid of zones, HQ on top; picking a zone shows its slots. */
function FrontLine({
  side,
  data,
  season,
}: {
  side: Side
  data: LinkGuildWarMapSide
  season: GuildWarSeason | undefined
}) {
  const { t } = useTranslation("guildWar")
  const { zoneName } = useGuildWarNames()
  const zoneLabel = useZoneLabel(season)
  const numbers = useNumberFormat()
  // Held by place: each sync parses new zone objects, so the open zone is looked up again.
  const [pickedAt, setPickedAt] = useState<{
    row: number
    column: number
  } | null>(null)
  const picked =
    pickedAt === null
      ? undefined
      : data.zones.find(
          (zone) => zone.row === pickedAt.row && zone.column === pickedAt.column
        )
  const isPicked = (zone: LinkGuildWarMapZone) => zone === picked
  return (
    <section
      aria-label={t(side === "ours" ? "map.ours" : "map.enemy")}
      className="flex min-w-0 flex-1 flex-col gap-2"
      data-testid={`guild-war-map-${side}`}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-sm font-medium">
          {t(side === "ours" ? "map.ours" : "map.enemy")}
        </h3>
        {data.score === null ? null : (
          <span className="text-xs text-muted-foreground tabular-nums">
            {t("map.score", { score: numbers.format(data.score) })}
          </span>
        )}
        {data.tokensLeft === null || data.tokensTotal === null ? null : (
          <span className="text-xs text-muted-foreground tabular-nums">
            {t("map.tokens", {
              left: data.tokensLeft,
              total: data.tokensTotal,
            })}
          </span>
        )}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {frontLineRows(data.zones)
          .flat()
          .map((zone) => {
            const { beaten, total } = zoneProgress(zone)
            const label = zoneLabel(zone)
            const visualId = zone.zoneType
              ? season?.zones.find((entry) => entry.id === zone.zoneType)
                  ?.visualId
              : undefined
            const yours = zone.halves.some((half) => half.yours)
            return (
              <Pressable
                aria-expanded={isPicked(zone)}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-lg border p-1.5 text-center text-xs",
                  !zone.revealed && "bg-muted text-muted-foreground",
                  total > 0 && beaten === total && "opacity-60",
                  isPicked(zone) && "border-primary bg-primary/10"
                )}
                data-testid="guild-war-map-zone"
                disabled={!zone.revealed}
                key={`${zone.row}-${zone.column}`}
                onClick={() =>
                  setPickedAt(
                    isPicked(zone)
                      ? null
                      : { row: zone.row, column: zone.column }
                  )
                }
              >
                {zone.revealed ? (
                  <EntityIcon
                    alt=""
                    className="object-contain"
                    size="icon"
                    src={visualId ? guildWarZoneIcon(visualId) : undefined}
                  />
                ) : (
                  <EyeOff aria-hidden="true" className="size-icon" />
                )}
                <span className="line-clamp-2 text-xs/tight wrap-break-word">
                  {label}
                </span>
                {yours ? (
                  <Badge data-testid="guild-war-map-yours" variant="secondary">
                    {t("map.yours")}
                  </Badge>
                ) : null}
                {zone.revealed && total > 0 ? (
                  <span className="flex items-center gap-0.5 tabular-nums">
                    {beaten === total ? (
                      <Skull aria-hidden="true" className="size-icon-xs" />
                    ) : null}
                    {t("map.beaten", { beaten, total })}
                  </span>
                ) : null}
              </Pressable>
            )
          })}
      </div>
      {picked ? (
        <ZoneDetails
          label={picked.zoneType ? zoneName(season, picked.zoneType) : ""}
          season={season}
          zone={picked}
        />
      ) : null}
    </section>
  )
}

/** The halves of your guild's zones that you defend, with their slots. */
function MyDefense({
  stored,
  season,
}: {
  stored: StoredLinkWarMap
  season: GuildWarSeason | undefined
}) {
  const { t } = useTranslation("guildWar")
  const zoneLabel = useZoneLabel(season)
  const halves = myDefense(stored.map)
  return (
    <section
      aria-labelledby="guild-war-defense-heading"
      className="flex flex-col gap-2"
      data-testid="guild-war-my-defense"
    >
      <h3 className="text-sm font-medium" id="guild-war-defense-heading">
        {t("defense.heading")}
      </h3>
      {halves.length === 0 ? (
        <EmptyState size="compact" title={t("defense.none")} />
      ) : (
        halves.map((half) => (
          <div
            className="flex flex-col gap-1.5 rounded-lg border p-3"
            key={`${half.zone.row}-${half.zone.column}`}
          >
            <span className="text-sm font-medium">
              {t("defense.zone", {
                zone: zoneLabel(half.zone),
                beaten: half.beaten,
                total: half.slots.length,
              })}
            </span>
            <ul className="flex flex-col gap-1.5">
              {half.slots.map((slot) => (
                <SlotRow key={slot.slot} slot={slot} />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  )
}

/**
 * The war map (spec: guild-war-offense): both front lines as the last synced game file showed
 * them, from this device only, and the player's own defense. Hidden enemy zones stay hidden.
 * Nothing without a map of this war.
 */
export function WarMap({
  stored,
  season,
}: {
  stored: StoredLinkWarMap | null
  season: GuildWarSeason | undefined
}) {
  if (!stored) return null
  return <WarMapContent season={season} stored={stored} />
}

function WarMapContent({
  stored,
  season,
}: {
  stored: StoredLinkWarMap
  season: GuildWarSeason | undefined
}) {
  const { t, i18n } = useTranslation("guildWar")
  const nowMs = useNow(60_000)
  const when = formatRelativeTime(
    Date.parse(stored.fileWrittenAt),
    i18n.language,
    nowMs
  )
  return (
    <section
      aria-labelledby="guild-war-map-heading"
      className="flex flex-col gap-3 rounded-xl border bg-card p-4"
      data-testid="guild-war-map"
    >
      <div className="flex flex-col gap-0.5">
        <h2 className="text-sm font-medium" id="guild-war-map-heading">
          {t("map.heading")}
        </h2>
        <p className="text-xs text-muted-foreground">
          {t("map.hint", { when: when ?? "" })}
        </p>
      </div>
      {stored.map.youFound ? null : (
        <Alert data-testid="guild-war-map-not-found" variant="warning">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{t("map.notFound")}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-4 lg:flex-row">
        <FrontLine data={stored.map.enemy} season={season} side="enemy" />
        <FrontLine data={stored.map.ours} season={season} side="ours" />
      </div>
      {stored.map.youFound ? (
        <MyDefense season={season} stored={stored} />
      ) : null}
    </section>
  )
}
