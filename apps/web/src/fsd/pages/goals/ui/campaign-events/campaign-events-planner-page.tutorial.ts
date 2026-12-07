import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { Step } from "react-joyride"

import { useTourPageSteps } from "@/shared/tour"

type StepKey = "toolbar" | "tracks" | "list"

/**
 * Joyride tour for Plan › Campaign Events: the toolbar (project, Locations, event progress), the
 * Extremis / Standard tabs, then the ranked list. The tabs and the list are optional steps, since
 * neither renders while the plan fails or has no active goals, and the list not while it loads or
 * is empty. Desktop and mobile share the targets.
 */
export function useCampaignEventsPlannerTutorial() {
  const { t } = useTranslation()

  const steps = useMemo(() => {
    const step = (target: string, key: StepKey, optional = true): Step => ({
      target: `[data-testid="${target}"]`,
      title: t(`tour.campaignEventsPlanner.steps.${key}.title`),
      content: t(`tour.campaignEventsPlanner.steps.${key}.content`),
      ...(optional ? { data: { optional: true } } : {}),
    })
    const shared = [
      step("campaign-events-planner-toolbar", "toolbar", false),
      step("campaign-events-planner-tab-extremis", "tracks"),
      step("campaign-events-planner-list", "list"),
    ]
    return { desktop: shared, mobile: shared }
  }, [t])

  useTourPageSteps(steps)
}
