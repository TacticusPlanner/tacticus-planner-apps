import { useTranslation } from "react-i18next"
import { abilityIcon } from "@workspace/game-catalog"
import type { EquipmentStorageModel } from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"
import { cn } from "@workspace/ui/lib/utils"

import type { AbilityTextEntry, RulesText } from "@/shared/ability-text"

import { AbilityPanel } from "./ability-panel"

/** Static class names (Tailwind can't see built ones) for a relic's rarity-coloured frame. */
const RARITY_BORDER: Record<Rarity, string> = {
  Common: "border-(--rarity-common)",
  Uncommon: "border-(--rarity-uncommon)",
  Rare: "border-(--rarity-rare)",
  Epic: "border-(--rarity-epic)",
  Legendary: "border-(--rarity-legendary)",
  Mythic: "border-(--rarity-mythic)",
}

/**
 * A relic's ability as a panel: unique or shared (naming the other characters for a shared one),
 * the ability's art in a rarity-coloured round frame, and its rules text by level for `unitName`.
 */
export function RelicAbilityPanel({
  relic,
  characterId,
  unitName,
  factionId,
  text,
  rules,
  level,
  playerLevel,
  onLevelChange,
  nameOf,
  headingLevel = "h2",
  namesUnit = false,
  "data-testid": testId,
}: {
  relic: EquipmentStorageModel
  /** The character the values are shown for. */
  characterId: string
  unitName: string
  factionId: string
  text: AbilityTextEntry | undefined
  rules: RulesText<unknown>
  level: number
  playerLevel?: number
  onLevelChange: (level: number) => void
  nameOf: (unitId: string) => string
  headingLevel?: "h2" | "h3" | "h4"
  /** Say whose values these are, for a page about the relic rather than about the character. */
  namesUnit?: boolean
  "data-testid": string
}) {
  const { t } = useTranslation(["library", "equipmentItems"])
  const sharedWith = relic.allowedUnits.filter((id) => id !== characterId)
  const icon = abilityIcon(relic.abilityId)
  return (
    <AbilityPanel
      kind={t(
        relic.isUniqueRelic
          ? "characterUnit.relic.unique"
          : "characterUnit.relic.shared"
      )}
      note={
        [
          namesUnit
            ? t("characterUnit.relic.valuesFor", { name: unitName })
            : undefined,
          !relic.isUniqueRelic && sharedWith.length > 0
            ? t("characterUnit.relic.sharedWith", {
                names: sharedWith.map(nameOf).join(", "),
              })
            : undefined,
        ]
          .filter(Boolean)
          .join(" · ") || undefined
      }
      name={t(`equipmentItems:${relic.id}`, { defaultValue: relic.name })}
      iconSrc={icon}
      // The relic's ability art is round, so its frame is too.
      iconClassName={cn(
        "shrink-0 rounded-full border-2",
        RARITY_BORDER[relic.rarity]
      )}
      text={text}
      rules={rules}
      rarity={relic.rarity}
      unitName={unitName}
      factionId={factionId}
      level={level}
      onLevelChange={onLevelChange}
      maxLevel={relic.levels.length}
      playerLevel={playerLevel}
      chartFromZero={false}
      headingLevel={headingLevel}
      data-testid={testId}
    />
  )
}
