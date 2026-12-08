import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { Step } from "react-joyride"

import type { TourPageSteps } from "@/shared/tour"

/**
 * The list (`/library/campaigns`) covers the campaigns; a campaign's page covers its header (allowed
 * factions) and its battles, which open their enemies. Desktop and mobile share the steps.
 */
export function useCampaignsTutorial(onCampaignPage: boolean): TourPageSteps {
  const { t } = useTranslation("library")

  return useMemo<TourPageSteps>(() => {
    const step = (key: string, target: string, placement: Step["placement"]) =>
      ({
        target: `[data-testid="${target}"]`,
        title: t(`campaigns.tour.steps.${key}.title`, { defaultValue: key }),
        content: t(`campaigns.tour.steps.${key}.content`, {
          defaultValue: key,
        }),
        placement,
      }) satisfies Step

    const steps = onCampaignPage
      ? [
          step("header", "campaign-header", "bottom"),
          step("battles", "campaign-battles", "top"),
        ]
      : [step("list", "campaigns-list", "top")]
    return { desktop: steps, mobile: steps }
  }, [onCampaignPage, t])
}
