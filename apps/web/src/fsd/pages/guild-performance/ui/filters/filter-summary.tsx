import { Fragment } from "react"
import { useTranslation } from "react-i18next"
import { X } from "lucide-react"
import { Pressable } from "@workspace/ui/components/pressable"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import type {
  GuildRaidBossPick,
  GuildRaidDifficulty,
  GuildRaidFilterRequest,
} from "@/entities/guild-raid/performance"
import { useRaidBossDisplay } from "@/entities/raid-boss"
import { DIFFICULTIES } from "@/features/guild-raid-filters"

import { sameBosses } from "../../model/performance-filters"

/**
 * The line under the toolbar: the guild's default view in words ("Legendary + Mythic bosses · boss ·
 * battle hits · no killing blows"), or each filter group that differs from it as a removable chip.
 */
export function FilterSummary({
  filter,
  base,
  appliedBosses,
  onChange,
}: {
  filter: GuildRaidFilterRequest
  /** The guild's default filters. */
  base: GuildRaidFilterRequest
  appliedBosses: readonly GuildRaidBossPick[]
  onChange: (filter: GuildRaidFilterRequest) => void
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const display = useRaidBossDisplay()
  const rarity = (difficulty: GuildRaidDifficulty) =>
    t(`progression:rarities.${difficulty}`, { defaultValue: difficulty })

  const chips: {
    key: string
    label: string
    /** The chip's full content when its label only counts it, one line each. */
    hint?: string[]
    clear: () => void
  }[] = []
  if (!sameBosses(filter.bosses, base.bosses)) {
    const picks = filter.bosses
    const names = (picks ?? []).map((pick) =>
      t("guildPerformance:summary.pick", {
        boss: display.name(pick.bossId),
        rarity: rarity(pick.difficulty),
      })
    )
    chips.push({
      key: "bosses",
      label:
        picks === null
          ? t("guildPerformance:summary.autoBosses")
          : picks.length === 0
            ? t("guildPerformance:summary.noBosses")
            : picks.length <= 2
              ? names.join(", ")
              : t("guildPerformance:summary.picks", { count: picks.length }),
      hint: names.length > 2 ? names : undefined,
      clear: () => onChange({ ...filter, bosses: base.bosses }),
    })
  }
  if (filter.encounters !== base.encounters) {
    chips.push({
      key: "enc",
      label: t(`guildPerformance:filters.encounter.${filter.encounters}`),
      clear: () => onChange({ ...filter, encounters: base.encounters }),
    })
  }
  if (filter.damage !== base.damage) {
    chips.push({
      key: "dmg",
      label: t(`guildPerformance:summary.damage.${filter.damage}`),
      clear: () => onChange({ ...filter, damage: base.damage }),
    })
  }
  if (filter.kills !== base.kills) {
    chips.push({
      key: "kills",
      label: t(`guildPerformance:summary.kills.${filter.kills}`),
      clear: () => onChange({ ...filter, kills: base.kills }),
    })
  }

  if (chips.length === 0) {
    const rarities = DIFFICULTIES.filter((difficulty) =>
      appliedBosses.some((pick) => pick.difficulty === difficulty)
    ).map(rarity)
    const parts = [
      // The automatic pick is the five highest sets the guild hit (the loop once it gets there), not a set of
      // rarities.
      base.bosses === null
        ? t("guildPerformance:summary.parts.loop")
        : t("guildPerformance:summary.parts.bosses", {
            rarities: rarities.join(" + "),
          }),
      t(`guildPerformance:summary.parts.encounters.${base.encounters}`),
      t(`guildPerformance:summary.parts.damage.${base.damage}`),
      t(`guildPerformance:summary.parts.kills.${base.kills}`),
    ]
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="gp-filter-summary"
      >
        {t("guildPerformance:summary.default", { parts: parts.join(" · ") })}
      </p>
    )
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      data-testid="gp-filter-summary"
    >
      {chips.map((chip) => {
        const button = (
          <Pressable
            aria-label={t("guildPerformance:summary.remove", {
              // Keep the visible text first so speech input can target it.
              filter: chip.hint
                ? `${chip.label}: ${chip.hint.join(", ")}`
                : chip.label,
            })}
            className="inline-flex items-center gap-1 rounded-full border border-primary bg-primary/10 px-2.5 py-0.5 text-sm pointer-coarse:py-2"
            data-testid={`gp-filter-chip-${chip.key}`}
            onClick={chip.clear}
            type="button"
          >
            {chip.label}
            <X aria-hidden className="size-icon-sm" />
          </Pressable>
        )
        // A counted chip ("5 picks") names what it counts on hover and focus; a tap still removes it.
        return chip.hint ? (
          <Tooltip key={chip.key}>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent data-testid={`gp-filter-chip-${chip.key}-hint`}>
              <ul>
                {chip.hint.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </TooltipContent>
          </Tooltip>
        ) : (
          <Fragment key={chip.key}>{button}</Fragment>
        )
      })}
    </div>
  )
}
