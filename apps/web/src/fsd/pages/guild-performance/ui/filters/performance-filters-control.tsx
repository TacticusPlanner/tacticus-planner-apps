import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import type {
  GuildRaidAvailableBoss,
  GuildRaidBossPick,
  GuildRaidFilterRequest,
} from "@/entities/guild-raid/performance"
import {
  BossSetPicker,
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
  bosses,
  onChange,
  extra,
}: {
  /** A page's own filter fields (Performance's Exclude players), counted and cleared with the rest. */
  extra?: { count: number; onClear: () => void; fields: ReactNode }
  filter: GuildRaidFilterRequest
  /** The guild's default filters, which the count and Clear measure against. */
  base: GuildRaidFilterRequest
  /** The bosses to pick from; left out while their list couldn't be read, and the other filters still work. */
  bosses:
    | {
        available: readonly GuildRaidAvailableBoss[]
        /** The pick the API applied (the automatic one while `filter.bosses` is null). */
        applied: readonly GuildRaidBossPick[]
      }
    | undefined
  onChange: (filter: GuildRaidFilterRequest) => void
}) {
  const { t } = useTranslation("guildPerformance")

  return (
    <FiltersControl
      count={changedFilterCount(filter, base) + (extra?.count ?? 0)}
      onClear={extra ? extra.onClear : () => onChange(base)}
      size="form"
      testId="gp-filters"
    >
      <p className="text-sm text-muted-foreground">{t("filters.everyTab")}</p>
      <GuildRaidFilterFields
        bosses={
          bosses ? (
            <FilterField label={t("filters.bosses")}>
              <BossSetPicker
                available={bosses.available}
                onChange={(picked) => onChange({ ...filter, bosses: picked })}
                picked={filter.bosses ?? bosses.applied}
              />
            </FilterField>
          ) : null
        }
        filter={filter}
        onChange={onChange}
      />
      {extra?.fields}
    </FiltersControl>
  )
}
