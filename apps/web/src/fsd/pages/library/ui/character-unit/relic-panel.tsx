import type { ComponentProps } from "react"
import { useTranslation } from "react-i18next"
import type { EquipmentStorageModel } from "@workspace/game-catalog"

import type { AbilityTextEntry, RulesText } from "@/shared/ability-text"
import { RelicAbilityPanel } from "@/widgets/ability-panel"

import { DetailsCard } from "./character-details-sections"

/**
 * The Relic panel: the character's relic and its ability by level (see `RelicAbilityPanel`). A
 * character without a relic gets a card saying so.
 */
export function RelicPanel({
  relic,
  ...props
}: Omit<
  ComponentProps<typeof RelicAbilityPanel>,
  "relic" | "data-testid" | "headingLevel" | "namesUnit"
> & {
  relic: EquipmentStorageModel | undefined
  text: AbilityTextEntry | undefined
  rules: RulesText<unknown>
}) {
  const { t } = useTranslation("library")
  if (!relic)
    return (
      <DetailsCard
        title={t("characterUnit.relic.kind")}
        data-testid="unit-relic"
      >
        <p
          className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground"
          data-testid="unit-relic-none"
        >
          {t("characterUnit.relic.none", { name: props.unitName })}
        </p>
      </DetailsCard>
    )
  return <RelicAbilityPanel {...props} data-testid="unit-relic" relic={relic} />
}
