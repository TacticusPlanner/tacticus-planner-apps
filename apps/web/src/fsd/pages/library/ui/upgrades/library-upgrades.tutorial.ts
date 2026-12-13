import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { Step } from "react-joyride"

import type { TourPageSteps } from "@/shared/tour"

/** The Upgrades list's Find controls and its first tile; the same targets on desktop and mobile. */
export function useLibraryUpgradesTutorial(): TourPageSteps {
  const { t } = useTranslation("library")
  return useMemo<TourPageSteps>(() => {
    const steps: Step[] = [
      {
        target: '[data-testid="library-upgrades-find"]',
        title: t("upgrades.tour.find.title"),
        content: t("upgrades.tour.find.content"),
        placement: "bottom",
      },
      {
        target: '[data-testid="library-upgrade-tile"]',
        title: t("upgrades.tour.upgrade.title"),
        content: t("upgrades.tour.upgrade.content"),
        placement: "bottom",
        data: { optional: true },
      },
    ]
    return { desktop: steps, mobile: steps }
  }, [t])
}
