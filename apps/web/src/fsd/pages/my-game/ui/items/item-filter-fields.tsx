import { useTranslation } from "react-i18next"
import {
  equipmentSlotIcon,
  factionIcon,
  rarityIcon,
} from "@workspace/game-catalog"
import { rarityOrder } from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"

import { ITEM_SLOT_TYPES } from "@/shared/equipment"
import { EntityIcon, FilterField, MultiSelect } from "@/shared/ui"

const optionIcon = (src: string | undefined) => (
  <EntityIcon alt="" className="shrink-0" size="icon" src={src} />
)

/** One filter option: an id and its display name. */
export type ItemFilterOption = { id: string; name: string }

/** Rarity, several at once, each with its game icon: the Items tabs' shared field. */
export function RarityFilterField({
  value,
  onChange,
  testId,
}: {
  value: readonly Rarity[]
  onChange: (rarity: Rarity[]) => void
  testId: string
}) {
  const { t } = useTranslation(["myItems", "progression"])
  return (
    <FilterField icon="rarity" label={t("filters.rarity")}>
      <MultiSelect
        clearLabel={t("filters.clearRarities")}
        data-testid={testId}
        label={t("filters.rarity")}
        onChange={onChange}
        options={rarityOrder.map((rarity) => ({
          value: rarity,
          label: t(`progression:rarities.${rarity}`, { defaultValue: rarity }),
          icon: optionIcon(rarityIcon(rarity)),
        }))}
        placeholder={t("filters.allRarities")}
        value={value}
      />
    </FilterField>
  )
}

/** Item slot, several at once, each with its game icon: the Items tabs' shared field. */
export function SlotFilterField({
  value,
  onChange,
  testId,
}: {
  value: readonly string[]
  onChange: (slot: string[]) => void
  testId: string
}) {
  const { t } = useTranslation(["myItems", "gameUi"])
  return (
    <FilterField icon="itemSlot" label={t("filters.slot")}>
      <MultiSelect
        clearLabel={t("filters.clearSlots")}
        data-testid={testId}
        label={t("filters.slot")}
        onChange={onChange}
        options={ITEM_SLOT_TYPES.map((slot) => ({
          value: slot,
          label: t(`gameUi:items.slots.${slot}`),
          icon: optionIcon(equipmentSlotIcon(slot)),
        }))}
        placeholder={t("filters.allSlots")}
        value={value}
      />
    </FilterField>
  )
}

/** Faction, several at once, each with its game icon: the Items tabs' shared field. */
export function FactionFilterField({
  options,
  value,
  onChange,
  testId,
}: {
  options: readonly ItemFilterOption[]
  value: readonly string[]
  onChange: (faction: string[]) => void
  testId: string
}) {
  const { t } = useTranslation("myItems")
  return (
    <FilterField icon="faction" label={t("filters.faction")}>
      <MultiSelect
        clearLabel={t("filters.clearFactions")}
        data-testid={testId}
        label={t("filters.faction")}
        onChange={onChange}
        options={options.map((faction) => ({
          value: faction.id,
          label: faction.name,
          icon: optionIcon(factionIcon(faction.id)),
        }))}
        placeholder={t("filters.allFactions")}
        value={value}
      />
    </FilterField>
  )
}
