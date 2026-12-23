import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { X } from "lucide-react"
import {
  abilityBadgeIcon,
  allianceOrbIcon,
  datamineAssetUrl,
  equipmentSlotIcon,
  UpgradeIcons,
} from "@workspace/game-catalog"
import type { GameIcon } from "@workspace/game-catalog"
import { IconButton } from "@workspace/ui/components/icon-button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import type { FactionGroup, UnitId } from "@workspace/game-domain"

import { EntityIcon, FilterField, UnitCombobox } from "@/shared/ui"
import type { FilterLabelIconKind } from "@/shared/ui"

import { LIBRARY_OFFER_EVENT_FILTERS } from "../../model/offers/library-offers"
import type { LibraryOffersQuery } from "../../model/offers/library-offers"
import { OFFER_REWARD_KINDS } from "../../model/offers/offer-reward-kinds"
import type { OfferRewardKind } from "../../model/offers/offer-reward-kinds"
import { offerEventKindIcon } from "../../model/offers/use-library-offers"

/** A Select item can't have an empty value, so "All …" has this one. */
const ALL = "__all__"

const REWARD_KIND_ICONS: Record<OfferRewardKind, GameIcon | undefined> = {
  orbs: allianceOrbIcon("Legendary", "Imperial"),
  upgrades: UpgradeIcons.craftedBadge,
  items: equipmentSlotIcon("I_Crit"),
  abilityBadges: abilityBadgeIcon("Legendary", "Imperial"),
  mowComponents: datamineAssetUrl(
    "atlases/ui_machines_of_war_tokens_imperial.webp"
  ),
}

/** The Filters panel: the event that sells an offer, its category, and what it pays or for whom. */
export function OfferFilterFields({
  query,
  update,
  categories,
  categoryLabel,
  unitGroups,
  unitIcon,
}: {
  query: LibraryOffersQuery
  update: (patch: Partial<LibraryOffersQuery>) => void
  categories: readonly string[]
  categoryLabel: (category: string) => string
  unitGroups: FactionGroup[]
  unitIcon: (unit: UnitId) => string | undefined
}) {
  const { t } = useTranslation("library")
  return (
    <div className="grid gap-3" data-testid="library-offers-filter-fields">
      <SelectField
        allLabel={t("offers.toolbar.allEvents")}
        icon="event"
        label={t("offers.toolbar.event")}
        onChange={(event) => update({ event })}
        options={LIBRARY_OFFER_EVENT_FILTERS.map((kind) => ({
          value: kind,
          label:
            kind === "none"
              ? t("offers.events.none")
              : t(`offers.events.kinds.${kind}`),
          icon: kind === "none" ? undefined : offerEventKindIcon(kind),
        }))}
        value={query.event}
      />
      <SelectField
        allLabel={t("offers.toolbar.allCategories")}
        icon="offerCategory"
        label={t("offers.toolbar.category")}
        onChange={(category) => update({ category })}
        options={categories.map((category) => ({
          value: category,
          label: categoryLabel(category),
        }))}
        value={query.category}
      />
      <SelectField
        allLabel={t("offers.toolbar.allRewards")}
        icon="reward"
        label={t("offers.toolbar.reward")}
        onChange={(reward) => update({ reward })}
        options={OFFER_REWARD_KINDS.map((kind) => ({
          value: kind,
          label: t(`offers.toolbar.rewardKinds.${kind}`),
          icon: REWARD_KIND_ICONS[kind],
        }))}
        value={query.reward}
      />
      <FilterField icon="unit" label={t("offers.toolbar.unit")}>
        <div
          className="flex items-center gap-1"
          data-testid="library-offers-unit"
        >
          {/* The combobox fills its box, so the box shrinks to leave room for the clear button. */}
          <div className="flex min-w-0 flex-1">
            <UnitCombobox
              emptyText={t("offers.toolbar.unitEmpty")}
              groups={unitGroups}
              icon={unitIcon}
              onChange={(unit) => update({ unit })}
              placeholder={t("offers.toolbar.allUnits")}
              value={query.unit === "" ? undefined : (query.unit as UnitId)}
            />
          </div>
          {query.unit === "" ? null : (
            <IconButton
              label={t("offers.toolbar.clearUnit")}
              onClick={() => update({ unit: "" })}
            >
              <X aria-hidden />
            </IconButton>
          )}
        </div>
      </FilterField>
    </div>
  )
}

/** One filter that keeps one value, or all of them ("" ). */
function SelectField<T extends string>({
  label,
  icon,
  allLabel,
  options,
  value,
  onChange,
}: {
  label: string
  icon: FilterLabelIconKind
  allLabel: string
  options: readonly { value: T; label: string; icon?: GameIcon }[]
  value: T | ""
  onChange: (value: T | "") => void
}) {
  return (
    <FilterField icon={icon} label={label}>
      {({ id }): ReactNode => (
        <Select
          onValueChange={(next) =>
            onChange(
              options.find((option) => option.value === next)?.value ?? ""
            )
          }
          value={value === "" ? ALL : value}
        >
          <SelectTrigger className="w-full" id={id}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="start" position="popper">
            <SelectItem value={ALL}>{allLabel}</SelectItem>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                <span className="flex items-center gap-2">
                  {option.icon === undefined ? null : (
                    <EntityIcon alt="" size="icon" src={option.icon} />
                  )}
                  {option.label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </FilterField>
  )
}
