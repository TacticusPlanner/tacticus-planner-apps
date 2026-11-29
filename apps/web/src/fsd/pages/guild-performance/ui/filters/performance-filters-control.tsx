import { useTranslation } from "react-i18next"
import { Switch } from "@workspace/ui/components/switch"

import type {
  GuildRaidAvailableBoss,
  GuildRaidBossPick,
  GuildRaidDamageFilter,
  GuildRaidEncounterFilter,
  GuildRaidFilterRequest,
} from "@/entities/guild-raid/performance"
import { FilterField, FiltersControl, SegmentedControl } from "@/shared/ui"

import {
  changedFilterCount,
  DEFAULT_FILTER,
} from "../../model/performance-filters"
import { BossRarityGrid } from "./boss-rarity-grid"

/**
 * The toolbar's Filters: the boss × rarity pick, Encounters, Damage and killing blows. They apply to
 * every tab and are saved as they change; "Clear filters" goes back to the default.
 */
export function PerformanceFiltersControl({
  filter,
  available,
  appliedBosses,
  onChange,
}: {
  filter: GuildRaidFilterRequest
  available: readonly GuildRaidAvailableBoss[]
  /** The pick the API applied (the automatic one while `filter.bosses` is null). */
  appliedBosses: readonly GuildRaidBossPick[]
  onChange: (filter: GuildRaidFilterRequest) => void
}) {
  const { t } = useTranslation("guildPerformance")

  return (
    <FiltersControl
      count={changedFilterCount(filter)}
      onClear={() => onChange(DEFAULT_FILTER)}
      size="form"
      testId="gp-filters"
    >
      <p className="text-sm text-muted-foreground">{t("filters.everyTab")}</p>
      <FilterField label={t("filters.bosses")}>
        <BossRarityGrid
          available={available}
          onChange={(bosses) => onChange({ ...filter, bosses })}
          picked={filter.bosses ?? appliedBosses}
        />
      </FilterField>
      <FilterField label={t("filters.encounters")}>
        <SegmentedControl<GuildRaidEncounterFilter>
          label={t("filters.encounters")}
          onValueChange={(encounters) => onChange({ ...filter, encounters })}
          options={[
            { value: "Boss", label: t("filters.encounter.Boss") },
            { value: "Primes", label: t("filters.encounter.Primes") },
            { value: "All", label: t("filters.encounter.All") },
          ]}
          value={filter.encounters}
        />
      </FilterField>
      <FilterField label={t("filters.damage")}>
        <SegmentedControl<GuildRaidDamageFilter>
          label={t("filters.damage")}
          onValueChange={(damage) => onChange({ ...filter, damage })}
          options={[
            { value: "Battle", label: t("filters.damageType.Battle") },
            { value: "Bomb", label: t("filters.damageType.Bomb") },
            { value: "All", label: t("filters.damageType.All") },
          ]}
          value={filter.damage}
        />
      </FilterField>
      <FilterField inline label={t("filters.kills")}>
        {({ id }) => (
          <Switch
            checked={filter.kills === "Include"}
            id={id}
            onCheckedChange={(checked) =>
              onChange({ ...filter, kills: checked ? "Include" : "Exclude" })
            }
          />
        )}
      </FilterField>
    </FiltersControl>
  )
}
