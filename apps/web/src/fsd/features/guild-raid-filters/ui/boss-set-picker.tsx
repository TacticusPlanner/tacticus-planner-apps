import { useTranslation } from "react-i18next"
import { rarityIcon } from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import type {
  GuildRaidAvailableBoss,
  GuildRaidBossPick,
  GuildRaidDifficulty,
} from "@/entities/guild-raid/performance"
import { RaidBossPortrait, useRaidBossDisplay } from "@/entities/raid-boss"
import { EntityIcon, TruncatedText } from "@/shared/ui"

import { loopPicks, setRows, sortPicks } from "../model/boss-picks"

const pairKey = (pick: { bossId: string; difficulty: GuildRaidDifficulty }) =>
  `${pick.bossId}:${pick.difficulty}`

/**
 * "Bosses in the data": a row per rarity, the highest first, and a chip per set the season fought, led by its
 * position code (M1, L4) over the boss's portrait and name. A rarity's label toggles its row; the presets pick
 * the loop (the five highest sets), every Legendary and Mythic boss, or nothing. Changes apply at once through
 * `onChange` with the whole new pick.
 */
export function BossSetPicker({
  available,
  picked,
  onChange,
}: {
  available: readonly GuildRaidAvailableBoss[]
  picked: readonly GuildRaidBossPick[]
  onChange: (picks: GuildRaidBossPick[]) => void
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const on = new Set(picked.map(pairKey))
  const rows = setRows(available)
  const rarityName = (difficulty: GuildRaidDifficulty) =>
    t(`progression:rarities.${difficulty}`, { defaultValue: difficulty })

  const commit = (picks: readonly GuildRaidBossPick[]) =>
    onChange(
      sortPicks(picks.map(({ bossId, difficulty }) => ({ bossId, difficulty })))
    )
  const toggle = (pairs: readonly GuildRaidAvailableBoss[]) => {
    const allOn = pairs.every((pair) => on.has(pairKey(pair)))
    const keys = new Set(pairs.map(pairKey))
    commit(
      allOn
        ? picked.filter((pick) => !keys.has(pairKey(pick)))
        : [...picked, ...pairs.filter((pair) => !on.has(pairKey(pair)))]
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="boss-set-picker">
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => commit(loopPicks(available))}
          size="sm"
          variant="outline"
        >
          {t("guildPerformance:filters.presets.loop")}
        </Button>
        <Button
          onClick={() =>
            commit(
              available.filter(
                (pair) =>
                  pair.difficulty === "Legendary" ||
                  pair.difficulty === "Mythic"
              )
            )
          }
          size="sm"
          variant="outline"
        >
          {t("guildPerformance:filters.presets.legendaryMythic")}
        </Button>
        <Button onClick={() => commit([])} size="sm" variant="ghost">
          {t("guildPerformance:filters.presets.clear")}
        </Button>
      </div>
      <div className="flex flex-col gap-3" role="group">
        {rows.map((row) => (
          <div
            className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3"
            key={row.difficulty}
          >
            <button
              aria-label={t("guildPerformance:filters.toggleRarity", {
                rarity: rarityName(row.difficulty),
              })}
              className="flex items-center gap-1.5 self-start rounded-md interactive-surface p-1 text-left text-sm font-medium sm:w-28 sm:shrink-0 sm:py-2 pointer-coarse:py-2.5"
              onClick={() => toggle(row.pairs)}
              type="button"
            >
              <EntityIcon alt="" size="icon" src={rarityIcon(row.difficulty)} />
              {rarityName(row.difficulty)}
            </button>
            <div className="flex min-w-0 flex-wrap gap-1.5">
              {row.pairs.map((pair) => (
                <SetChip
                  checked={on.has(pairKey(pair))}
                  key={pairKey(pair)}
                  onToggle={() => toggle([pair])}
                  pair={pair}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function SetChip({
  pair,
  checked,
  onToggle,
}: {
  pair: GuildRaidAvailableBoss
  checked: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation("guildPerformance")
  const display = useRaidBossDisplay()
  const code = t(`filters.code.${pair.difficulty}`, { set: pair.set + 1 })
  const name = display.name(pair.bossId)

  return (
    <button
      aria-checked={checked}
      aria-label={t("filters.setPick", { code, boss: name })}
      className={cn(
        "flex w-28 items-center gap-2 rounded-lg border p-1.5 text-left transition-colors pointer-coarse:p-2",
        checked
          ? "border-primary bg-primary/15"
          : "border-border interactive-surface"
      )}
      onClick={onToggle}
      role="checkbox"
      type="button"
    >
      <RaidBossPortrait
        name={name}
        rounded="lg"
        size="icon"
        src={display.portrait(pair.bossId)}
      />
      <span className="flex min-w-0 flex-col">
        <span
          className={cn(
            "text-sm font-semibold tabular-nums",
            checked ? "text-primary" : undefined
          )}
        >
          {code}
        </span>
        <TruncatedText className="text-xs text-muted-foreground">
          {name}
        </TruncatedText>
      </span>
    </button>
  )
}
