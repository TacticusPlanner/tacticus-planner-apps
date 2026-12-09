import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { Step } from "react-joyride"

import { useTourPageSteps } from "@/shared/tour"
import type { TourPageSteps } from "@/shared/tour"

type StepKey =
  | "picker"
  | "header"
  | "readiness"
  | "prep"
  | "battles"
  | "detail"
  | "rewards"
  | "tracking"
  | "team"
  | "estimate"

/**
 * Joyride tour for Dailies > Quest: the quest picker (once the catalog has quests), the header, then
 * (with battle data) what the roster clears, the rank-up prep list when it shows, the battle list
 * and, on desktop, the selected battle's team, estimate and detail, then the rewards and, for the
 * current quest, the manual tracking at the end. Mobile follows the page's phone order and points at
 * the first tier, since the detail opens in a full-screen battle view. The flags gate steps whose
 * targets are not rendered, since react-joyride cannot recover from a missing one.
 */
export function useQuestTutorial({
  hasPicker = false,
  hasBattles,
  browsing,
  hasPrep,
  hasEstimate,
}: {
  /** The quest picker renders (the catalog has quests). */
  hasPicker?: boolean
  hasBattles: boolean
  browsing: boolean
  /** The prep list renders (a synced roster). */
  hasPrep: boolean
  hasEstimate: boolean
}) {
  const { t } = useTranslation("dailies")

  const steps = useMemo<TourPageSteps>(() => {
    const step = (target: string, key: StepKey): Step => ({
      target: `[data-testid="${target}"]`,
      title: t(`tour.quest.steps.${key}.title`),
      content: t(`tour.quest.steps.${key}.content`),
    })
    const picker = hasPicker ? [step("quest-picker", "picker")] : []
    const ahead = hasBattles
      ? [
          step("quest-readiness", "readiness"),
          ...(hasPrep ? [step("quest-prep", "prep")] : []),
        ]
      : []
    const after = hasBattles
      ? [
          step("quest-rewards", "rewards"),
          ...(browsing ? [] : [step("quest-tracking", "tracking")]),
        ]
      : []
    return {
      desktop: [
        ...picker,
        step("quest-status", "header"),
        ...ahead,
        ...(hasBattles
          ? [
              step("quest-battle-list", "battles"),
              step("quest-team", "team"),
              ...(hasEstimate ? [step("quest-estimate", "estimate")] : []),
              step("quest-battle-detail", "detail"),
            ]
          : []),
        ...after,
      ],
      mobile: [
        ...picker,
        step("quest-status", "header"),
        ...ahead,
        ...(hasBattles ? [step("quest-tier", "battles")] : []),
        ...after,
      ],
    }
  }, [t, hasPicker, hasBattles, browsing, hasPrep, hasEstimate])

  useTourPageSteps(steps)
}
