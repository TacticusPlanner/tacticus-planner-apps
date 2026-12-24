import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Skull } from "lucide-react"
import {
  guildWarBuffIcon,
  guildWarZoneIcon,
  rarityIcon,
} from "@workspace/game-catalog"
import { rankOrder, startingProgression } from "@workspace/game-domain"
import { Badge } from "@workspace/ui/components/badge"
import { cn } from "@workspace/ui/lib/utils"

import { TeamUnitPortrait } from "@/entities/team"
import { formatShortDate, useNumberFormat } from "@/shared/lib"
import { EntityIcon, HintTrigger } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import { asCell } from "../lib/battlefield"
import type { GuildWarSeason } from "../lib/season"
import { lineupUnitView } from "../model/capped-view"
import { enemyBuffs } from "../model/enemy-draft"
import { LINK_SOURCE } from "../model/lineup-edit"
import { startingHealth } from "../model/repeat-attack"
import type {
  GuildWarAttack,
  GuildWarEnemyUnit,
  GuildWarLineupUnit,
} from "../model/types"
import { useGuildWarNames } from "../model/use-guild-war-names"
import { useCellLabel } from "./offense/use-cell-label"

/** The `source` of an attack a Link sync logged. */

function LineupPortrait({
  unit,
  kind,
  cap,
  lost,
}: {
  unit: GuildWarLineupUnit
  kind: "character" | "mow"
  cap: GuildWarAttack["rarityCap"]
  lost: boolean
}) {
  const { t } = useTranslation("guildWar")
  const unitName = useUnitName()
  const name = unitName(kind === "mow" ? "Mow" : "Character", unit.unitId)
  return (
    <li
      aria-label={lost ? t("attack.unitLost", { name }) : name}
      className="relative flex"
      data-lost={lost ? "true" : undefined}
    >
      <TeamUnitPortrait
        className={cn(lost && "opacity-60 grayscale")}
        unit={lineupUnitView(kind, unit, cap)}
      />
      {lost ? (
        <Skull
          aria-hidden="true"
          className="absolute -top-1 -left-1 size-icon-sm rounded-full bg-background p-0.5 text-destructive"
        />
      ) : null}
    </li>
  )
}

/** An attack's lineup as logged, shown at the cap it was logged at, the units lost greyed out. */
function AttackLineup({ attack }: { attack: GuildWarAttack }) {
  const { t } = useTranslation("guildWar")
  const lost = new Set(attack.lostUnitIds ?? [])
  return (
    <ul aria-label={t("attack.lineup")} className="flex flex-wrap gap-1">
      {attack.characters.map((unit) => (
        <LineupPortrait
          cap={attack.rarityCap}
          key={unit.unitId}
          kind="character"
          lost={lost.has(unit.unitId)}
          unit={unit}
        />
      ))}
      {attack.mow ? (
        <LineupPortrait
          cap={attack.rarityCap}
          kind="mow"
          lost={lost.has(attack.mow.unitId)}
          unit={attack.mow}
        />
      ) : null}
    </ul>
  )
}

/** "Won · 1 lost", "Lost" or "No result", and "From game" on an attack a Link sync logged. */
function AttackResultBadge({ attack }: { attack: GuildWarAttack }) {
  const { t } = useTranslation("guildWar")
  const lost = attack.lostUnitIds?.length ?? 0
  let result: ReactNode
  if (attack.result === "won") {
    result = (
      <Badge variant="secondary">
        {lost === 0 ? t("attack.won") : t("attack.wonLost", { count: lost })}
      </Badge>
    )
  } else if (attack.result === "lost") {
    result = <Badge variant="destructive">{t("attack.lost")}</Badge>
  } else {
    result = <Badge variant="outline">{t("attack.noResult")}</Badge>
  }
  if (attack.source !== LINK_SOURCE) return result
  return (
    <>
      {result}
      <Badge data-testid="guild-war-attack-from-game" variant="outline">
        {t("auto.fromGame")}
      </Badge>
    </>
  )
}

/** Zone, cell and the defenders' rarity of an attack: the zone's picture, "Armoury, row 3 right ·
 *  Epic" and the Epic icon. */
function AttackTargetText({
  attack,
  season,
}: {
  attack: GuildWarAttack
  season: GuildWarSeason | undefined
}) {
  const { t } = useTranslation(["guildWar", "progression"])
  const cellLabel = useCellLabel()
  const visualId = season?.zones.find(
    (zone) => zone.id === attack.zoneId
  )?.visualId
  return (
    <span className="flex items-center gap-1.5 text-sm font-medium">
      <EntityIcon
        alt=""
        className="object-contain"
        size="icon"
        src={visualId ? guildWarZoneIcon(visualId) : undefined}
      />
      {t("attack.target", {
        zone: cellLabel(
          season,
          attack.zoneId,
          asCell(attack.row, attack.column)
        ),
        rarity: t(`progression:rarities.${attack.rarityCap}`),
      })}
      <EntityIcon alt="" size="icon" src={rarityIcon(attack.rarityCap)} />
    </span>
  )
}

/** Whether an enemy unit was dead at the end of the attack (killed there or before it). */
const isDead = (unit: GuildWarEnemyUnit) =>
  unit.state === "killed" || unit.state === "killedEarlier"

/** "Aun'Shi: 0 / 1,206 · started at 240 / 1,206": a unit's Health at the end of the attack and,
 *  when the attack continues one that left it hurt, what it started on. Nothing when neither is
 *  known. */
function HealthLine({
  name,
  unit,
  started,
}: {
  name: string
  unit: GuildWarEnemyUnit
  started: { left: number; max: number } | null
}) {
  const { t } = useTranslation("guildWar")
  const numbers = useNumberFormat()
  const format = (value: number) => numbers.format(value)
  const parts = [
    unit.healthLeft !== null && unit.healthMax !== null
      ? t("attack.health", {
          left: format(unit.healthLeft),
          max: format(unit.healthMax),
        })
      : null,
    started && started.left < started.max
      ? t("attack.startedAt", {
          left: format(started.left),
          max: format(started.max),
        })
      : null,
  ].filter((part): part is string => part !== null)
  if (parts.length === 0) return null
  return (
    <li className="text-xs text-muted-foreground tabular-nums">
      {t("attack.unitHealth", { name, health: parts.join(" · ") })}
    </li>
  )
}

/** The enemy an attack met, when any was entered: its units with their rarity, rank, outcome and
 *  Health (and the Health they started on when the attack continues another), the zone buffs that
 *  were active (×2 when two zones gave one), and the map. */
function AttackEnemy({
  attack,
  attacks,
  season,
}: {
  attack: GuildWarAttack
  attacks: readonly GuildWarAttack[]
  season: GuildWarSeason | undefined
}) {
  const { t } = useTranslation("guildWar")
  const unitName = useUnitName()
  const { buffName, buffDescription } = useGuildWarNames()
  const enemy = attack.enemy
  if (!enemy) return null
  const units = [
    ...enemy.characters.map((unit) => ({ unit, kind: "character" as const })),
    ...(enemy.mow ? [{ unit: enemy.mow, kind: "mow" as const }] : []),
  ]
  const mapIndex = season?.maps.findIndex(
    (map) => map.boardId === enemy.boardId
  )
  const knownMap = mapIndex !== undefined && mapIndex >= 0
  const buffs = enemyBuffs(enemy)
  if (units.length === 0 && buffs.length === 0 && !knownMap) {
    return null
  }
  const nameOf = (unit: GuildWarEnemyUnit, kind: "character" | "mow") =>
    unitName(kind === "mow" ? "Mow" : "Character", unit.unitId)
  return (
    <div className="flex flex-col gap-1" data-testid="attack-enemy">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-xs text-muted-foreground">
          {t("attack.enemy")}
        </span>
        {units.length > 0 ? (
          <ul aria-label={t("attack.enemy")} className="flex flex-wrap gap-1">
            {units.map(({ unit, kind }) => {
              const name = nameOf(unit, kind)
              const label = unit.state
                ? `${name} (${t(`enemy.states.${unit.state}`)})`
                : name
              return (
                <li
                  aria-label={label}
                  className="relative flex"
                  data-state={unit.state ?? undefined}
                  key={unit.unitId}
                >
                  <TeamUnitPortrait
                    className={cn(isDead(unit) && "opacity-60 grayscale")}
                    unit={{
                      kind,
                      unitId: unit.unitId,
                      owned: true,
                      progression: unit.rarity
                        ? startingProgression(unit.rarity)
                        : undefined,
                      rank: rankOrder.find((rank) => rank === unit.rank),
                    }}
                  />
                  {isDead(unit) ? (
                    <Skull
                      aria-hidden="true"
                      className={cn(
                        "absolute -top-1 -left-1 size-icon-sm rounded-full bg-background p-0.5",
                        unit.state === "killed"
                          ? "text-destructive"
                          : "text-muted-foreground"
                      )}
                    />
                  ) : null}
                </li>
              )
            })}
          </ul>
        ) : null}
        {buffs.map(({ id, count }) => {
          const name =
            count > 1
              ? t("attack.buffTimes", { name: buffName(id), count })
              : buffName(id)
          return (
            <HintTrigger
              className="gap-1 text-xs"
              hint={buffDescription(
                season,
                id,
                attack.rarityCap,
                count > 1 ? count : undefined
              )}
              key={id}
              label={name}
            >
              <EntityIcon alt="" size="icon" src={guildWarBuffIcon(id)} />
              {name}
            </HintTrigger>
          )
        })}
        {/* A map outside the season's pool (an old war) has no number to show. */}
        {knownMap ? (
          <span className="text-xs text-muted-foreground">
            {t("enemy.mapOption", { number: mapIndex + 1 })}
          </span>
        ) : null}
      </div>
      <ul className="flex flex-col gap-0.5 empty:hidden">
        {units.map(({ unit, kind }) => (
          <HealthLine
            key={unit.unitId}
            name={nameOf(unit, kind)}
            started={startingHealth(attack, attacks, unit.unitId)}
            unit={unit}
          />
        ))}
      </ul>
    </div>
  )
}

/** One attack: target, when, result, lineup and enemy, plus the row's own actions. `attacks` are
 *  its war's, for the Health its enemies started on. */
export function AttackRow({
  attack,
  attacks = [],
  season,
  locale,
  actions,
}: {
  attack: GuildWarAttack
  attacks?: readonly GuildWarAttack[]
  season: GuildWarSeason | undefined
  locale: string
  actions?: ReactNode
}) {
  return (
    <li
      className="flex flex-col gap-2 rounded-xl border bg-card p-3"
      data-attack={attack.id}
      data-testid="guild-war-attack"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <AttackTargetText attack={attack} season={season} />
        <span className="text-xs text-muted-foreground">
          {formatShortDate(attack.attackedAt, locale)}
        </span>
        <AttackResultBadge attack={attack} />
        {actions === undefined ? null : (
          <span className="ml-auto">{actions}</span>
        )}
      </div>
      <AttackLineup attack={attack} />
      <AttackEnemy attack={attack} attacks={attacks} season={season} />
      {attack.notes ? (
        <p
          className="text-sm wrap-break-word text-muted-foreground italic"
          data-testid="attack-notes"
        >
          {attack.notes}
        </p>
      ) : null}
    </li>
  )
}
