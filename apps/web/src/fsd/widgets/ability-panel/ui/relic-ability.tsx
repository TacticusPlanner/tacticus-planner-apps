import { useCallback, useState } from "react"
import type { EquipmentStorageModel } from "@workspace/game-catalog"

import { useAbilityText } from "@/shared/ability-text"
import { useUnitName } from "@/shared/unit-name"

import { relicAbilityUnit } from "../model/relic-ability-unit"
import { RelicAbilityPanel } from "./relic-ability-panel"

/**
 * The ability a relic gives, on a page about the relic (an item's details or Library page): its
 * rules text by level, for the character it is unique to (or `preferred`, e.g. its wearer), with a
 * level stepper starting at `initialLevel`. Nothing when the relic has no character in the catalog.
 */
export function RelicAbility({
  relic,
  characters,
  preferred,
  initialLevel = 1,
  playerLevel,
  headingLevel = "h3",
  "data-testid": testId,
}: {
  relic: EquipmentStorageModel
  characters: ReadonlyMap<string, { faction: string }>
  preferred?: string
  initialLevel?: number
  playerLevel?: number
  headingLevel?: "h2" | "h3" | "h4"
  "data-testid": string
}) {
  const unit = relicAbilityUnit(relic, characters, preferred)
  const [level, setLevel] = useState(
    Math.min(Math.max(initialLevel, 1), relic.levels.length)
  )
  const rules = useAbilityText([relic.abilityId])
  const unitNameOf = useUnitName()
  const nameOf = useCallback(
    (id: string) => unitNameOf("Character", id),
    [unitNameOf]
  )
  if (!unit) return null
  return (
    <RelicAbilityPanel
      characterId={unit.id}
      data-testid={testId}
      factionId={unit.faction}
      headingLevel={headingLevel}
      level={level}
      nameOf={nameOf}
      namesUnit
      onLevelChange={setLevel}
      playerLevel={playerLevel}
      relic={relic}
      rules={rules}
      text={rules.text(relic.abilityId)}
      unitName={nameOf(unit.id)}
    />
  )
}
