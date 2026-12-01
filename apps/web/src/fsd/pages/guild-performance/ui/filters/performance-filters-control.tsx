import { useTranslation } from "react-i18next"

import type {
  GuildRaidAvailableBoss,
  GuildRaidBossPick,
  GuildRaidFilterRequest,
} from "@/entities/guild-raid/performance"
import {
  BossRarityGrid,
  GuildRaidFilterFields,
} from "@/features/guild-raid-filters"
import { FilterField, FiltersControl } from "@/shared/ui"

import { changedFilterCount } from "../../model/performance-filters"

/**
 * The toolbar's Filters: the boss × rarity pick, Encounters, Damage and killing blows. They apply to
 * every tab and are saved as they change; "Clear filters" goes back to the guild's default filters.
 */
export function PerformanceFiltersControl({
  filter,
  base,
  available,
  appliedBosses,
  onChange,
}: {
  filter: GuildRaidFilterRequest
  /** The guild's default filters, which the count and Clear measure against. */
  base: GuildRaidFilterRequest
  available: readonly GuildRaidAvailableBoss[]
  /** The pick the API applied (the automatic one while `filter.bosses` is null). */
  appliedBosses: readonly GuildRaidBossPick[]
  onChange: (filter: GuildRaidFilterRequest) => void
}) {
  const { t } = useTranslation("guildPerformance")

  return (
    <FiltersControl
      count={changedFilterCount(filter, base)}
      onClear={() => onChange(base)}
      size="form"
      testId="gp-filters"
    >
      <p className="text-sm text-muted-foreground">{t("filters.everyTab")}</p>
      <GuildRaidFilterFields
        bosses={
          <FilterField label={t("filters.bosses")}>
            <BossRarityGrid
              available={available}
              onChange={(bosses) => onChange({ ...filter, bosses })}
              picked={filter.bosses ?? appliedBosses}
            />
          </FilterField>
        }
        filter={filter}
        onChange={onChange}
      />
    </FiltersControl>
  )
}
