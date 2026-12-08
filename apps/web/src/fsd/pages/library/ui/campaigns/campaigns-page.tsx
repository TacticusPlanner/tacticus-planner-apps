import { Navigate, useParams } from "react-router"
import { useTranslation } from "react-i18next"

import { useTourPageSteps } from "@/shared/tour"
import { EmptyState, LocalReadFailure } from "@/shared/ui"

import { useCampaignLibrary } from "../../model/campaigns/use-campaign-library"
import { CAMPAIGNS_PATH } from "../../model/campaigns/campaign-library"
import { CampaignDetailPage } from "./campaign-detail-page"
import { CampaignsList } from "./campaigns-list"
import { CampaignsSkeleton } from "./campaigns-skeleton"
import { useCampaignsTutorial } from "./campaigns.tutorial"

/**
 * Library › Campaigns (`/library/campaigns`): every campaign, each opening its own page
 * (`/library/campaigns/{slug}`) that lists its battles; a battle opens its enemies and their stats
 * in the shared campaign battle dialog. One route for both, like the NPCs collection.
 */
export function CampaignsPage() {
  const { t } = useTranslation("library")
  const { entityId } = useParams()
  const read = useCampaignLibrary()
  useTourPageSteps(useCampaignsTutorial(Boolean(entityId)))

  if (read.status === "loading") {
    return (
      <CampaignsSkeleton
        detail={Boolean(entityId)}
        label={t("campaigns.loading")}
      />
    )
  }
  if (read.status === "error") return <LocalReadFailure retry={read.retry} />

  const entries = read.data
  if (entries.length === 0) {
    return (
      <EmptyState
        description={t("campaigns.unavailable")}
        testId="campaigns-library-empty"
      />
    )
  }
  if (!entityId) return <CampaignsList entries={entries} />

  const entry = entries.find((candidate) => candidate.slug === entityId)
  // A campaign the catalog doesn't have goes back to the list rather than inventing one.
  if (!entry) return <Navigate replace to={CAMPAIGNS_PATH} />
  return <CampaignDetailPage entries={entries} entry={entry} />
}
