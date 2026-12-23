import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { Step } from "react-joyride"

import { useTourPageSteps } from "@/shared/tour"

/** Home's own tour, walking its dashboard widgets. Reached via the "Tour this page" control
 *  (PageTourButton); the app-wide navigation tour stays behind the persistent "Show me around"
 *  control and is unaffected by this registration - see tour-provider.tsx's two tour kinds. */
export function useHomePageTutorial() {
  const { t } = useTranslation("events")
  const steps = useMemo(() => {
    const createStep = (
      target: string,
      key:
        | "rightNow"
        | "raids"
        | "legendaryEvent"
        | "upcoming"
        | "projects"
        | "navigation"
        | "calendar"
        | "search"
        | "quickLinks"
        | "events"
        | "tokens"
    ): Step => ({
      target,
      title: t(`tour.home.steps.${key}.title`),
      content: t(`tour.home.steps.${key}.content`),
    })
    const calendar: Step[] = [
      createStep('[data-testid="events-calendar-navigation"]', "navigation"),
      createStep('[data-testid="events-calendar"]', "calendar"),
    ]
    const desktop: Step[] = [
      createStep('[data-testid="home-right-now"]', "rightNow"),
      createStep('[data-testid="home-raids-widget"]', "raids"),
      createStep('[data-testid="home-legendary-event"]', "legendaryEvent"),
      createStep('[data-testid="home-events-widget"]', "upcoming"),
      createStep('[data-testid="home-projects-widget"]', "projects"),
      ...calendar,
    ]
    // The phone layout (phone/phone-home.tsx): search, quick links, token tiles, events.
    const mobile: Step[] = [
      createStep('[data-testid="home-search"]', "search"),
      createStep('[data-testid="home-quick-links"]', "quickLinks"),
      createStep('[data-testid="token-availability"]', "tokens"),
      createStep('[data-testid="home-events"]', "events"),
      createStep('[data-testid="home-legendary-event"]', "legendaryEvent"),
      ...calendar,
    ]
    return { desktop, mobile }
  }, [t])
  useTourPageSteps(steps)
}
