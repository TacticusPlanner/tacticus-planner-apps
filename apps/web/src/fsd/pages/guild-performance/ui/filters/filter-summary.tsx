import { useTranslation } from "react-i18next"
import { X } from "lucide-react"

import type {
  GuildRaidBossPick,
  GuildRaidDifficulty,
  GuildRaidFilterRequest,
} from "@/entities/guild-raid/performance"
import { useRaidBossDisplay } from "@/entities/raid-boss"

import { DEFAULT_FILTER, DIFFICULTIES } from "../../model/performance-filters"

/**
 * The line under the toolbar: the default view in words ("Legendary + Mythic bosses · boss · battle hits
 * · no killing blows"), or each changed filter group as a removable chip.
 */
export function FilterSummary({
  filter,
  appliedBosses,
  onChange,
}: {
  filter: GuildRaidFilterRequest
  appliedBosses: readonly GuildRaidBossPick[]
  onChange: (filter: GuildRaidFilterRequest) => void
}) {
  const { t } = useTranslation(["guildPerformance", "progression"])
  const display = useRaidBossDisplay()
  const rarity = (difficulty: GuildRaidDifficulty) =>
    t(`progression:rarities.${difficulty}`, { defaultValue: difficulty })

  const chips: { key: string; label: string; clear: () => void }[] = []
  if (filter.bosses !== null) {
    const picks = filter.bosses
    chips.push({
      key: "bosses",
      label:
        picks.length === 0
          ? t("guildPerformance:summary.noBosses")
          : picks.length <= 2
            ? picks
                .map((pick) =>
                  t("guildPerformance:summary.pick", {
                    boss: display.name(pick.bossId),
                    rarity: rarity(pick.difficulty),
                  })
                )
                .join(", ")
            : t("guildPerformance:summary.picks", { count: picks.length }),
      clear: () => onChange({ ...filter, bosses: null }),
    })
  }
  if (filter.encounters !== DEFAULT_FILTER.encounters) {
    chips.push({
      key: "enc",
      label: t(`guildPerformance:filters.encounter.${filter.encounters}`),
      clear: () =>
        onChange({ ...filter, encounters: DEFAULT_FILTER.encounters }),
    })
  }
  if (filter.damage !== DEFAULT_FILTER.damage) {
    chips.push({
      key: "dmg",
      label: t(`guildPerformance:summary.damage.${filter.damage}`),
      clear: () => onChange({ ...filter, damage: DEFAULT_FILTER.damage }),
    })
  }
  if (filter.kills !== DEFAULT_FILTER.kills) {
    chips.push({
      key: "kills",
      label: t("guildPerformance:summary.withKills"),
      clear: () => onChange({ ...filter, kills: DEFAULT_FILTER.kills }),
    })
  }

  if (chips.length === 0) {
    const rarities = DIFFICULTIES.filter((difficulty) =>
      appliedBosses.some((pick) => pick.difficulty === difficulty)
    ).map(rarity)
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="gp-filter-summary"
      >
        {t("guildPerformance:summary.default", {
          rarities: rarities.join(" + "),
        })}
      </p>
    )
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      data-testid="gp-filter-summary"
    >
      {chips.map((chip) => (
        <button
          aria-label={t("guildPerformance:summary.remove", {
            filter: chip.label,
          })}
          className="inline-flex items-center gap-1 rounded-full border border-band-around interactive-surface px-2.5 py-0.5 text-sm text-band-around pointer-coarse:py-2"
          key={chip.key}
          onClick={chip.clear}
          type="button"
        >
          {chip.label}
          <X aria-hidden className="size-icon-sm" />
        </button>
      ))}
    </div>
  )
}
