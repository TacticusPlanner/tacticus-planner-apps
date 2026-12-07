import { useState } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Tabs, TabsContent } from "@workspace/ui/components/tabs"

import type { CampaignEventTier } from "@/entities/campaign-insight"
import { CreateGoalButton, useGlobalGoalPlan } from "@/entities/goal"
import {
  ProjectSelect,
  useLinkedSelectedProjectId,
  useProjects,
} from "@/entities/project"
import { usePlanInsights } from "@/features/goal-planning"
import {
  CountBadge,
  EmptyState,
  PageTabsList,
  PageTabsTrigger,
  PageToolbar,
} from "@/shared/ui"

import {
  EVENT_TRACK_TIERS,
  isEventTrackTier,
  tracksOfTier,
} from "../../model/campaign-events/event-tracks-view"
import type { InsightsGoalInfo } from "../../model/insights/insights-view"
import type { FarmingLocations } from "../../model/shared/farming-locations"
import { FarmingLocationsControl } from "../shared/farming-locations-control"
import { useCampaignEventsPlannerTutorial } from "./campaign-events-planner-page.tutorial"
import { EventTrackList } from "./event-track-list"

/**
 * Plan › Campaign Events (V1's Plan › Campaign Events): every campaign event, running or not, ranked
 * per track (Extremis, Standard) by how much of the plan its battles drop, with each needed
 * material's node, energy and goals. It reads the same plan run as Insights and shares its remembered
 * project selection; Locations and the track tab are this page's own.
 */
export function CampaignEventsPlannerPage() {
  const { t } = useTranslation()
  const projects = useProjects()
  const [projectId, setProjectId] = useLinkedSelectedProjectId(projects)
  const [locations, setLocations] = useState<FarmingLocations>("reached")
  const [tier, setTier] = useState<CampaignEventTier>("extremis")
  useCampaignEventsPlannerTutorial()

  const globalPlan = useGlobalGoalPlan()
  const scopedGoals = projectId
    ? globalPlan.entries.filter((entry) =>
        entry.goal.projectIds.includes(projectId)
      )
    : globalPlan.entries
  const {
    result,
    loading,
    isError: insightsError,
    retry: retryInsights,
  } = usePlanInsights(
    projectId ? scopedGoals.map((entry) => entry.goal.goalId) : null
  )
  const tracks = {
    reached: result.eventTracks,
    all: result.allLocations.eventTracks,
  }[locations]

  const goalInfoById = new Map<string, InsightsGoalInfo>(
    scopedGoals.map((member) => [
      member.goal.goalId,
      {
        entityType: member.goal.entityType,
        entityId: member.goal.entityId,
        goalType: member.goal.goalType,
        globalPriority: member.goal.globalPriority,
      },
    ])
  )

  return (
    <div className="flex flex-col gap-6" data-testid="campaign-events-planner">
      <PageToolbar
        find={
          <ProjectSelect
            allowAll
            onProjectIdChange={setProjectId}
            projectId={projectId}
            projects={projects.projects}
            testId="campaign-events-planner-project-select"
          />
        }
        testId="campaign-events-planner-toolbar"
        view={
          <FarmingLocationsControl
            onValueChange={setLocations}
            testId="campaign-events-planner-locations"
            value={locations}
          />
        }
      />

      {globalPlan.isError || insightsError ? (
        <Card data-testid="campaign-events-planner-error">
          <CardHeader>
            <CardTitle>{t("goals.insights.loadError")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button
              onClick={globalPlan.isError ? globalPlan.retry : retryInsights}
              size="sm"
              variant="outline"
            >
              {t("goals.insights.retry")}
            </Button>
          </CardContent>
        </Card>
      ) : !projectId &&
        !globalPlan.loading &&
        globalPlan.active.length === 0 ? (
        <EmptyState
          actions={<CreateGoalButton />}
          description={t("goals.campaignEvents.noGoalsDescription")}
          testId="campaign-events-planner-empty"
          title={t("goals.insights.noGoalsTitle")}
        />
      ) : (
        <Tabs
          onValueChange={(value) => {
            if (isEventTrackTier(value)) setTier(value)
          }}
          value={tier}
        >
          <PageTabsList aria-label={t("goals.campaignEvents.trackLabel")}>
            {EVENT_TRACK_TIERS.map((option) => (
              <PageTabsTrigger
                data-testid={`campaign-events-planner-tab-${option}`}
                key={option}
                value={option}
              >
                {t(`goals.campaignEvents.tracks.${option}`)}
                {loading ? null : (
                  <CountBadge count={tracksOfTier(tracks, option).length} />
                )}
              </PageTabsTrigger>
            ))}
          </PageTabsList>
          {EVENT_TRACK_TIERS.map((option) => (
            <TabsContent className="pt-4" key={option} value={option}>
              {loading ? (
                <div
                  className="flex flex-col gap-3"
                  data-testid="campaign-events-planner-loading"
                >
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : (
                <TrackPanel
                  goalInfoById={goalInfoById}
                  locations={locations}
                  onShowAll={() => setLocations("all")}
                  projectId={projectId ?? null}
                  tier={option}
                  tracks={tracksOfTier(tracks, option)}
                />
              )}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  )
}

/** One track's ranked events, or why there are none. */
function TrackPanel({
  tracks,
  tier,
  locations,
  onShowAll,
  goalInfoById,
  projectId,
}: {
  tracks: ReturnType<typeof tracksOfTier>
  tier: CampaignEventTier
  locations: FarmingLocations
  onShowAll: () => void
  goalInfoById: ReadonlyMap<string, InsightsGoalInfo>
  projectId: string | null
}) {
  const { t } = useTranslation()
  if (tracks.length === 0) {
    const track = t(`goals.campaignEvents.tracks.${tier}`)
    return locations === "reached" ? (
      <EmptyState
        actions={
          <>
            <Button onClick={onShowAll} variant="outline">
              {t("goals.campaignEvents.showAllLocations")}
            </Button>
            {/* Reached follows event progress, which the game doesn't always sync. */}
            <Button asChild variant="ghost">
              <Link to="/my-game/campaign-events">
                {t("goals.campaignEvents.updateProgress")}
              </Link>
            </Button>
          </>
        }
        description={t("goals.campaignEvents.noneReachedDescription")}
        testId="campaign-events-planner-none"
        title={t("goals.campaignEvents.noneReached", { track })}
        variant="no-match"
      />
    ) : (
      <EmptyState
        description={t("goals.campaignEvents.noneDescription")}
        testId="campaign-events-planner-none"
        title={t("goals.campaignEvents.none", { track })}
      />
    )
  }
  return (
    <EventTrackList
      goalInfoById={goalInfoById}
      projectId={projectId}
      tracks={tracks}
    />
  )
}
