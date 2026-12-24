import { useTranslation } from "react-i18next"

import type { LevelRequirementPreview } from "../../model/goal-creation-form/use-level-requirement-preview"
import { InfoHint } from "../shared/info-hint"
import { ManualXpField } from "../shared/manual-xp-field"
import { numberFormat } from "@/shared/lib"

/** The level a Rank/Ability target needs, on that goal's own creation card — required level, current
 * level, the raw XP gap, and (after owned XP books) the books and gold still to apply. Ordinary
 * information on the goal: it is never a goal of its own, a suggestion, or a blocker
 * (integrate-level-progression-into-rank-goals). Renders nothing once the level is sufficient. */
export function LevelRequirementNote({
  preview,
  xpBookRarity,
  manualXp,
  onManualXpChange,
}: {
  preview: LevelRequirementPreview | undefined
  /** The user's selected XP-book equivalent rarity (Planning settings, default Legendary) — the
   *  book count above is already expressed in it (`computeLevelGoalCost`'s `rarity` param); this is
   *  only for naming that rarity in the label. */
  xpBookRarity?: string
  /** The goal's "Manually farm XP": its books and gold are then not the plan's to find. */
  manualXp: boolean
  onManualXpChange: (manualXp: boolean) => void
}) {
  const { t, i18n } = useTranslation(["common", "progression"])
  if (!preview) return null
  const fmt = (value: number) =>
    numberFormat(i18n.resolvedLanguage).format(value)

  return (
    <div
      className="grid gap-0.5 rounded-2xl border p-3 text-sm"
      data-testid="create-goal-level-requirement"
    >
      <p className="flex items-center gap-1.5 font-medium">
        {t("goals.create.levelRequirement.title", {
          required: preview.requiredLevel,
          current: preview.currentLevel,
        })}
        <InfoHint text={t("goals.create.levelRequirement.note")} />
      </p>
      <p>
        {t("goals.create.levelRequirement.xpRemaining", {
          xp: fmt(preview.remainingXp),
        })}
      </p>
      {preview.cost && !manualXp ? (
        <>
          <p data-testid="create-goal-level-cost">
            {t("goals.create.level.booksNeeded", {
              count: preview.cost.books,
              rarity: t(`progression:rarities.${xpBookRarity ?? "Legendary"}`, {
                defaultValue: xpBookRarity ?? "Legendary",
              }),
            })}
          </p>
          <p>
            {t("goals.create.level.goldToApply", { gold: preview.cost.gold })}
          </p>
        </>
      ) : null}
      <div className="mt-2">
        <ManualXpField checked={manualXp} onChange={onManualXpChange} />
      </div>
    </div>
  )
}
