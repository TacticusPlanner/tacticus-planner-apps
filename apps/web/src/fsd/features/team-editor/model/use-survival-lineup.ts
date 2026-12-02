import { useTranslation } from "react-i18next"

import type { TeamRuleFacts } from "@/entities/team"
import { useUnitName } from "@/shared/unit-name"

import type { LineupFeatured } from "./lineup-unit"
import type { TeamDraft } from "./team-draft"
import type { PickerUnit } from "./unit-picker"

/** What a Survival team's editor adds to the lineup and the picker. */
export interface SurvivalLineup {
  /** The featured hero, shown first and fixed in the lineup; null for any other team. */
  featured: LineupFeatured | null
  /** The event's character cap, for the count and the picker; null for any other team. */
  maxCharacters: number | null
  /** Blocks the characters not in the team once it holds the cap, saying why. */
  tileState:
    ((unit: PickerUnit) => { blockedReason: string } | undefined) | undefined
}

/**
 * A Survival team's featured hero and character cap. The featured hero always fights and is never
 * stored, so the lineup shows it first with the event's caps in its hint. Once the team holds the
 * cap, the picker blocks every other character with a reason; a team already over it (an imported
 * one) can only lose characters.
 */
export function useSurvivalLineup(
  draft: TeamDraft,
  facts: TeamRuleFacts
): SurvivalLineup {
  const { t } = useTranslation("teams")
  const unitName = useUnitName()
  const survival =
    draft.survivalEventKey === null
      ? undefined
      : facts.survivalEvents.get(draft.survivalEventKey)
  if (survival === undefined) {
    return { featured: null, maxCharacters: null, tileState: undefined }
  }
  const { featuredCharacterId, maxCharacters, mowsAllowed } = survival
  const hero = unitName("Character", featuredCharacterId)
  const caps = t(mowsAllowed ? "survival.caps" : "survival.capsNoMows", {
    characters: maxCharacters,
  })
  const count = draft.characterIds.length
  const blockedReason = t("picker.teamFull", { count, max: maxCharacters })
  return {
    featured: {
      unitId: featuredCharacterId,
      hint: `${t("survival.featured", { hero })} ${caps}`,
    },
    maxCharacters,
    tileState:
      count >= maxCharacters
        ? (unit) =>
            unit.kind === "character" && !draft.characterIds.includes(unit.id)
              ? { blockedReason }
              : undefined
        : undefined,
  }
}
