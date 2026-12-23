import { useTranslation } from "react-i18next"
import { progressionVisual, rarityIcon } from "@workspace/game-catalog"
import { progressionRarity } from "@workspace/game-domain"
import { Badge } from "@workspace/ui/components/badge"

import { ASCENSION_STEP_PROGRESSION } from "@/entities/legendary-event"
import type { AscensionStep } from "@/entities/legendary-event"
import { EntityIcon } from "@/shared/ui"

import type { StepVerdict } from "../../model/plan-wizard/plan-ceiling"

const VERDICT_CLASS: Record<StepVerdict["kind"], string> = {
  reachableNow: "border-transparent bg-success text-success-foreground",
  needsUpgrades: "border-transparent bg-info-bg",
  close: "border-transparent bg-warning text-warning-foreground",
  // Neutral, not the destructive red: an out-of-reach target is advice, not an error (ui-style-guide
  // rule 12; LE audit 3, W6). The warning colour marks what the player can still act on.
  tooAmbitious: "border-transparent bg-muted text-muted-foreground",
}

/** Whether a reward step is within reach, as the Target cards and Review say it. */
export function VerdictBadge({
  verdict,
  checking,
  testId,
}: {
  verdict: StepVerdict["kind"]
  /** The verdict is being worked out again. */
  checking: boolean
  testId?: string
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <Badge
      className={checking ? undefined : VERDICT_CLASS[verdict]}
      data-testid={testId}
      variant="outline"
    >
      {t(`planWizard.target.verdicts.${checking ? "checking" : verdict}`)}
    </Badge>
  )
}

/** The step's own mark: the rarity it unlocks or ascends to, else its star. Decorative: the step's
 *  name is beside it. */
export function StepIcon({ step }: { step: AscensionStep }) {
  const progression = ASCENSION_STEP_PROGRESSION[step]
  const visual = progressionVisual(progression)
  const src =
    step === "unlock" || step === "mythic" || visual.kind !== "stars"
      ? rarityIcon(progressionRarity(progression))
      : visual.icon
  return <EntityIcon alt="" size="icon" src={src} />
}
