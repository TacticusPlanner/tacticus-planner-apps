import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Switch } from "@workspace/ui/components/switch"

import type {
  GuildRaidDamageFilter,
  GuildRaidEncounterFilter,
  GuildRaidFilterRequest,
} from "@/entities/guild-raid/performance"
import { FilterField, SegmentedControl } from "@/shared/ui"

/**
 * The Guild Raid filter body: the bosses field the caller supplies (with its own label), then Encounters,
 * Damage and killing blows. The segmented controls carry their own labels, so they sit outside FilterField. Used by the Guild Raid pages' Filters and by the Raid defaults card in Guild Settings.
 */
export function GuildRaidFilterFields({
  filter,
  bosses,
  disabled = false,
  onChange,
}: {
  filter: GuildRaidFilterRequest
  /** The labelled bosses field: the grid in a FilterField on the pages, Automatic/Custom on the Raid defaults card. */
  bosses: ReactNode
  disabled?: boolean
  onChange: (filter: GuildRaidFilterRequest) => void
}) {
  const { t } = useTranslation("guildPerformance")

  return (
    <>
      {bosses}
      <SegmentedControl<GuildRaidEncounterFilter>
        disabled={disabled}
        label={t("filters.encounters")}
        onValueChange={(encounters) => onChange({ ...filter, encounters })}
        options={[
          { value: "Boss", label: t("filters.encounter.Boss") },
          { value: "Primes", label: t("filters.encounter.Primes") },
          { value: "All", label: t("filters.encounter.All") },
        ]}
        value={filter.encounters}
      />
      <SegmentedControl<GuildRaidDamageFilter>
        disabled={disabled}
        label={t("filters.damage")}
        onValueChange={(damage) => onChange({ ...filter, damage })}
        options={[
          { value: "Battle", label: t("filters.damageType.Battle") },
          { value: "Bomb", label: t("filters.damageType.Bomb") },
          { value: "All", label: t("filters.damageType.All") },
        ]}
        value={filter.damage}
      />
      <FilterField inline label={t("filters.kills")}>
        {({ id }) => (
          <Switch
            checked={filter.kills === "Include"}
            disabled={disabled}
            id={id}
            onCheckedChange={(checked) =>
              onChange({ ...filter, kills: checked ? "Include" : "Exclude" })
            }
          />
        )}
      </FilterField>
    </>
  )
}
