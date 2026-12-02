import { useMemo } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { characterIcon, mowIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"

import { displayName } from "@/entities/guild-raid/performance"
import type { GuildRaidHit } from "@/entities/guild-raid/performance"
import { EncounterIcon, useRaidBossDisplay } from "@/entities/raid-boss"
import { DIFFICULTIES } from "@/features/guild-raid-filters"
import { EntityIcon } from "@/shared/ui"

import { enemyKey } from "../../model/damage-view"
import { usePerformanceContext } from "../../model/performance-context"

/** A hit list column with a filter. */
export type HitFilterColumn = "player" | "target" | "time" | "team"

export type ListColumn = Exclude<HitFilterColumn, "time">
type ListKey = "players" | "targets" | "units"

export const LIST_KEY: Record<ListColumn, ListKey> = {
  player: "players",
  target: "targets",
  team: "units",
}

export type Option = {
  value: string
  label: string
  detail?: string
  icon?: ReactNode
}

export type HitFilterOptions = Record<ListColumn, readonly Option[]>

/** Orders encounters by rarity, then set, then the boss before its primes. */
const targetRank = (hit: GuildRaidHit) =>
  (DIFFICULTIES.indexOf(hit.difficulty) * 1000 + hit.set) * 10 +
  hit.encounterIndex

/** What each column can be filtered by: the players, encounters and units of the unfiltered hits. */
export function useHitFilterOptions(
  hits: readonly GuildRaidHit[]
): HitFilterOptions {
  const { t } = useTranslation([
    "guildPerformance",
    "progression",
    "characters",
    "mows",
  ])
  const { flags } = usePerformanceContext()
  const display = useRaidBossDisplay()

  return useMemo(() => {
    const players = new Map<string, Option>()
    const targets = new Map<string, { option: Option; rank: number }>()
    const units = new Map<string, Option & { machine: boolean }>()
    for (const hit of hits) {
      if (!players.has(hit.player.playerId)) {
        const who = displayName(hit.player, flags)
        players.set(hit.player.playerId, {
          value: hit.player.playerId,
          label:
            who.kind === "named"
              ? who.label
              : t("guildPerformance:damage.guildmate"),
        })
      }
      const key = enemyKey(hit)
      if (!targets.has(key)) {
        targets.set(key, {
          rank: targetRank(hit),
          option: {
            value: key,
            label: display.encounterName(hit.unitSetId, hit.encounterIndex),
            detail: t("guildPerformance:damage.raritySet", {
              rarity: t(`progression:rarities.${hit.difficulty}`, {
                defaultValue: hit.difficulty,
              }),
              set: hit.set + 1,
            }),
            icon: (
              <EncounterIcon
                size="icon-lg"
                slot={hit.encounterIndex}
                unitSetId={hit.unitSetId}
              />
            ),
          },
        })
      }
      for (const unit of hit.units) {
        if (units.has(unit.unitId)) continue
        const machine = unit.kind === "machineOfWar"
        const label = machine
          ? t(`mows:${unit.unitId}`, { defaultValue: unit.unitId })
          : t(`characters:${unit.unitId}`, { defaultValue: unit.unitId })
        units.set(unit.unitId, {
          value: unit.unitId,
          label,
          machine,
          icon: (
            <EntityIcon
              alt=""
              className="rounded-full bg-muted"
              fallback={label}
              size="icon-lg"
              src={
                machine
                  ? mowIcon(unit.unitId as UnitId)
                  : characterIcon(unit.unitId as UnitId)
              }
            />
          ),
        })
      }
    }
    const byLabel = (a: Option, b: Option) => a.label.localeCompare(b.label)
    return {
      player: [...players.values()].toSorted(byLabel),
      target: [...targets.values()]
        .toSorted((a, b) => b.rank - a.rank)
        .map((entry) => entry.option),
      // Heroes first, then Machines of War.
      team: [...units.values()].toSorted((a, b) =>
        a.machine === b.machine ? byLabel(a, b) : a.machine ? 1 : -1
      ),
    }
  }, [hits, flags, display, t])
}
