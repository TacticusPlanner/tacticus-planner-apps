import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { Step } from "react-joyride"

import type { TourPageSteps } from "@/shared/tour"

/** The Offers list's Find controls and its first event group; the same targets on desktop and mobile. */
export function useLibraryOffersTutorial(): TourPageSteps {
  const { t } = useTranslation("library")
  return useMemo<TourPageSteps>(() => {
    const steps: Step[] = [
      {
        target: '[data-testid="library-offers-find"]',
        title: t("offers.tour.find.title"),
        content: t("offers.tour.find.content"),
        placement: "bottom",
      },
      {
        target: '[data-testid="library-offers-group-section"]',
        title: t("offers.tour.event.title"),
        content: t("offers.tour.event.content"),
        placement: "bottom",
        data: { optional: true },
      },
    ]
    return { desktop: steps, mobile: steps }
  }, [t])
}
