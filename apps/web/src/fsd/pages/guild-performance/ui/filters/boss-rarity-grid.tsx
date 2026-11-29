import { useTranslation } from "react-i18next"
import { rarityIcon } from "@workspace/game-catalog"
import { cn } from "@workspace/ui/lib/utils"

import type {
  GuildRaidAvailableBoss,
  GuildRaidBossPick,
  GuildRaidDifficulty,
} from "@/entities/guild-raid/performance"
import { useRaidBossDisplay } from "@/entities/raid-boss"
import { EntityIcon, HintTrigger } from "@/shared/ui"

import { bossRows } from "../../model/boss-rows"
import { DIFFICULTIES, sortPicks } from "../../model/performance-filters"

const pairKey = (bossId: string, difficulty: GuildRaidDifficulty) =>
  `${bossId}:${difficulty}`

/**
 * The "Bosses in the data" grid: a row per boss, a column per rarity. A cell is a checkbox for a pair the
 * season fought; a pair it never fought is a muted "·". A boss name toggles its row, a rarity header its
 * column. Changes apply at once through `onChange` with the whole new pick.
 */
export function BossRarityGrid({
  available,
  picked,
  onChange,
}: {
  available: readonly GuildRaidAvailableBoss[]
  picked: readonly GuildRaidBossPick[]
  onChange: (picks: GuildRaidBossPick[]) => void
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const display = useRaidBossDisplay()
  const fought = new Set(
    available.map((pair) => pairKey(pair.bossId, pair.difficulty))
  )
  const on = new Set(
    picked.map((pick) => pairKey(pick.bossId, pick.difficulty))
  )
  const columns = DIFFICULTIES.filter((difficulty) =>
    available.some((pair) => pair.difficulty === difficulty)
  )
  const rows = bossRows(available)
  const rarityName = (difficulty: GuildRaidDifficulty) =>
    t(`progression:rarities.${difficulty}`, { defaultValue: difficulty })

  const commit = (next: Set<string>) =>
    onChange(
      sortPicks(
        [...next].map((key) => {
          const separator = key.lastIndexOf(":")
          return {
            bossId: key.slice(0, separator),
            difficulty: key.slice(separator + 1) as GuildRaidDifficulty,
          }
        })
      )
    )

  const toggleAll = (keys: string[]) => {
    const next = new Set(on)
    const allOn = keys.every((key) => next.has(key))
    for (const key of keys) {
      if (allOn) next.delete(key)
      else next.add(key)
    }
    commit(next)
  }

  return (
    <div
      className="grid items-center gap-1"
      role="group"
      style={{
        gridTemplateColumns: `minmax(0,1fr) repeat(${columns.length}, auto)`,
      }}
    >
      <span />
      {columns.map((difficulty) => (
        <button
          aria-label={t("guildPerformance:filters.toggleRarity", {
            rarity: rarityName(difficulty),
          })}
          className="flex justify-center rounded-md interactive-surface p-1 pointer-coarse:p-2.5"
          key={difficulty}
          onClick={() =>
            toggleAll(
              rows
                .map((bossId) => pairKey(bossId, difficulty))
                .filter((key) => fought.has(key))
            )
          }
          type="button"
        >
          <EntityIcon alt="" size="icon" src={rarityIcon(difficulty)} />
        </button>
      ))}
      {rows.map((bossId) => {
        const name = display.name(bossId)
        return (
          <BossRow
            bossId={bossId}
            columns={columns}
            fought={fought}
            key={bossId}
            name={name}
            on={on}
            onToggleCell={(key) => {
              const next = new Set(on)
              if (next.has(key)) next.delete(key)
              else next.add(key)
              commit(next)
            }}
            onToggleRow={() =>
              toggleAll(
                columns
                  .map((difficulty) => pairKey(bossId, difficulty))
                  .filter((key) => fought.has(key))
              )
            }
            rarityName={rarityName}
          />
        )
      })}
    </div>
  )
}

function BossRow({
  bossId,
  name,
  columns,
  fought,
  on,
  onToggleCell,
  onToggleRow,
  rarityName,
}: {
  bossId: string
  name: string
  columns: readonly GuildRaidDifficulty[]
  fought: Set<string>
  on: Set<string>
  onToggleCell: (key: string) => void
  onToggleRow: () => void
  rarityName: (difficulty: GuildRaidDifficulty) => string
}) {
  const { t } = useTranslation("guildPerformance")
  return (
    <>
      <button
        className="truncate rounded-md interactive-surface p-1 text-left text-sm pointer-coarse:py-3"
        onClick={onToggleRow}
        type="button"
      >
        {name}
      </button>
      {columns.map((difficulty) => {
        const key = pairKey(bossId, difficulty)
        const label = t("filters.pair", {
          boss: name,
          rarity: rarityName(difficulty),
        })
        if (!fought.has(key)) {
          return (
            <HintTrigger
              className="justify-center text-muted-foreground"
              key={key}
              label={t("filters.notFought", { pair: label })}
            >
              <span className="flex size-7 items-center justify-center pointer-coarse:size-12">
                ·
              </span>
            </HintTrigger>
          )
        }
        const checked = on.has(key)
        return (
          <button
            aria-checked={checked}
            aria-label={label}
            className="flex size-7 items-center justify-center rounded-md interactive-surface pointer-coarse:size-12"
            key={key}
            onClick={() => onToggleCell(key)}
            role="checkbox"
            type="button"
          >
            <span
              className={cn(
                "size-4 rounded-sm border-2",
                checked
                  ? "border-primary bg-primary"
                  : "border-muted-foreground"
              )}
            />
          </button>
        )
      })}
    </>
  )
}
