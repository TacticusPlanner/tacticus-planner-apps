import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { Step } from "react-joyride"

import type { TourPageSteps } from "@/shared/tour"

const HUB_TOUR_TARGETS = {
  active: '[data-testid="legendary-events-group-active"]',
  noActive: '[data-testid="legendary-events-no-active"]',
  // The first card of Up next, else of Not announced yet.
  upcoming: '[data-upcoming] [data-testid="legendary-event-card"]',
} as const

/** The hub's page tour: the Active group (or the "nothing running" empty state, shown only when no
 *  event is up next either), then the first upcoming row when there is one. Desktop and mobile
 *  share targets; only placement differs. */
export function useLegendaryEventsHubTutorial({
  hasActive,
  hasUpNext,
  hasUpcoming,
}: {
  hasActive: boolean
  hasUpNext: boolean
  hasUpcoming: boolean
}): TourPageSteps {
  const { t } = useTranslation("legendaryEvents")
  return useMemo(() => {
    const step = (
      key: keyof typeof HUB_TOUR_TARGETS,
      placement: Step["placement"]
    ): Step => ({
      target: HUB_TOUR_TARGETS[key],
      placement,
      title: t(`tour.hub.steps.${key}.title`),
      content: t(`tour.hub.steps.${key}.content`),
    })
    const lead = hasActive
      ? [step("active", "bottom")]
      : hasUpNext
        ? []
        : [step("noActive", "bottom")]
    const build = (placement: Step["placement"]) => [
      ...lead,
      ...(hasUpcoming ? [step("upcoming", placement)] : []),
    ]
    return { desktop: build("right"), mobile: build("bottom") }
  }, [hasActive, hasUpNext, hasUpcoming, t])
}
