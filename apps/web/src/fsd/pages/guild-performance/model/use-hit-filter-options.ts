import { useMemo } from "react"
import { useTranslation } from "react-i18next"

import { displayName } from "@/entities/guild-raid/performance"
import type { GuildRaidHit } from "@/entities/guild-raid/performance"
import { useRaidBossDisplay } from "@/entities/raid-boss"

import { enemyKey, targetRank } from "./damage-view"
import type { HitFilterColumn } from "./hit-filters"
import { usePerformanceContext } from "./performance-context"

export type { HitFilterColumn }

export type ListColumn = Exclude<HitFilterColumn, "time">
type ListKey = "players" | "targets" | "units"

export const LIST_KEY: Record<ListColumn, ListKey> = {
  player: "players",
  target: "targets",
  team: "units",
}

/** What an option's icon shows; the picker draws it. */
export type OptionIcon =
  | { kind: "encounter"; unitSetId: string; slot: number }
  | { kind: "unit"; unitId: string; machine: boolean }

export type Option = {
  value: string
  label: string
  detail?: string
  icon?: OptionIcon
}

export type HitFilterOptions = Record<ListColumn, readonly Option[]>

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
            icon: {
              kind: "encounter",
              unitSetId: hit.unitSetId,
              slot: hit.encounterIndex,
            },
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
          icon: { kind: "unit", unitId: unit.unitId, machine },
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
