import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import {
  portraitVariationOf,
  useNpcLabels,
  useRarityFromStars,
} from "@/entities/npc"

import { usePageHead } from "@/shared/lib"
import { EmptyState } from "@/shared/ui"

import { NpcAbilities } from "./npc-abilities"
import { NpcAttacks } from "./npc-attacks"
import { NpcDetailHeader } from "./npc-detail-header"
import { NpcEncounters } from "./npc-encounters"
import { NpcStatCards } from "./npc-stat-cards"
import { NpcTraits } from "./npc-traits"
import type { NpcsPageViewProps } from "../../model/npcs/npcs-page.view-model"

type NpcDetailProps = Pick<
  NpcsPageViewProps,
  | "encounters"
  | "encounterPlaces"
  | "matchingPlaces"
  | "onOpenBattleVariation"
  | "encountersStatus"
  | "calendar"
  | "selectedGroup"
  | "selectedName"
  | "variationOptions"
  | "selectedVariation"
  | "onVariationChange"
  | "levels"
  | "selectedLevel"
  | "onLevelChange"
  | "onClearFilters"
  | "power"
> & { compact?: boolean }

/**
 * The selected NPC's detail: header (identity + Variation / Level selectors), stat cards for the
 * selected level, attack rows, and traits. Renders the no-matching-variation state when the active
 * filters exclude every variation of the selected group.
 */
export function NpcDetail({
  selectedGroup,
  selectedName,
  variationOptions,
  selectedVariation,
  onVariationChange,
  levels,
  selectedLevel,
  onLevelChange,
  onClearFilters,
  power,
  encounters,
  encounterPlaces,
  matchingPlaces,
  onOpenBattleVariation,
  encountersStatus,
  calendar,
  compact = false,
}: NpcDetailProps) {
  const { t } = useTranslation("library")
  const { factionName } = useNpcLabels()
  const rarity = useRarityFromStars(selectedLevel?.row.stars ?? 0)
  usePageHead(
    selectedGroup
      ? {
          title: selectedVariation
            ? t("seo.npcTitle", {
                name: selectedName,
                faction: factionName(selectedVariation.factionId),
              })
            : selectedName,
        }
      : undefined
  )

  if (!selectedGroup) return null

  if (!selectedVariation || !selectedLevel) {
    return (
      <EmptyState
        actions={
          <Button variant="outline" onClick={onClearFilters}>
            {t("npcs.clearFilters")}
          </Button>
        }
        description={t("npcs.noMatchingVariation")}
        testId="npcs-no-matching-variation"
        variant="no-match"
      />
    )
  }

  return (
    <div className="flex flex-col gap-6" data-testid="npc-detail">
      <NpcDetailHeader
        name={selectedName}
        factionId={selectedVariation.factionId}
        factionName={factionName(selectedVariation.factionId)}
        variationOptions={variationOptions}
        selectedVariationId={selectedVariation.id}
        portraitVariationId={portraitVariationOf(
          selectedGroup,
          selectedVariation.id
        )}
        characterId={selectedGroup.characterId}
        onVariationChange={onVariationChange}
        levels={levels}
        selectedLevel={selectedLevel}
        onLevelChange={onLevelChange}
        compact={compact}
      />
      <NpcStatCards
        row={selectedLevel.row}
        movement={selectedVariation.movement}
        power={power}
        compact={compact}
      />
      <NpcAttacks variation={selectedVariation} compact={compact} />
      <NpcAbilities
        activeAbilities={selectedVariation.activeAbilities}
        passiveAbilities={selectedVariation.passiveAbilities}
        abilityLevel={selectedLevel.row.abilityLevel}
        unitName={selectedName}
        rarity={rarity}
        compact={compact}
      />
      <NpcTraits traits={selectedVariation.traits} rarity={rarity} />
      <NpcEncounters
        encounters={encounters}
        encounterPlaces={encounterPlaces}
        matchingPlaces={matchingPlaces}
        onOpenBattleVariation={onOpenBattleVariation}
        encountersStatus={encountersStatus}
        calendar={calendar}
      />
    </div>
  )
}
