import { useState } from "react"
import { LockKeyhole } from "lucide-react"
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

import type { EventTrackTab } from "../../model/campaign-events/event-tracks-view"
import {
  EVENT_TRACK_TIERS,
  isEventTrackTier,
  tracksOfTier,
} from "../../model/campaign-events/event-tracks-view"
import { useCampaignEventSchedule } from "../../model/campaign-events/use-campaign-event-schedule"
import type { InsightsGoalInfo } from "../../model/insights/insights-view"
import { useCampaignEventsPlannerTutorial } from "./campaign-events-planner-page.tutorial"
import { EventScheduleNote } from "./event-schedule-note"
import { EventTrackList } from "./event-track-list"

/**
 * Plan › Campaign Events (V1's Plan › Campaign Events): every campaign event, running or not, ranked
 * for the whole event and per track (Extremis, Standard) by how much of the plan its battles drop, with each needed
 * material's node, energy and goals. Every battle counts, with the ones the player has not reached
 * marked locked. It reads the same plan run as Insights and shares its remembered project selection.
 */
export function CampaignEventsPlannerPage() {
  const { t } = useTranslation()
  const projects = useProjects()
  const [projectId, setProjectId] = useLinkedSelectedProjectId(projects)
  const [tier, setTier] = useState<EventTrackTab>("event")
  const schedule = useCampaignEventSchedule()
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
  // Every battle, reached or not: a node the player has not reached shows locked on its material.
  const tracks = result.allLocations.eventTracks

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
      />

      <EventScheduleNote
        runningLabel={
          tracks.find((track) => track.eventId === schedule.activeEventId)
            ?.label
        }
        schedule={schedule}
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
                  projectId={projectId ?? null}
                  runningEventId={schedule.activeEventId}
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
  goalInfoById,
  projectId,
  runningEventId,
}: {
  tracks: ReturnType<typeof tracksOfTier>
  tier: EventTrackTab
  goalInfoById: ReadonlyMap<string, InsightsGoalInfo>
  projectId: string | null
  runningEventId: string | null
}) {
  const { t } = useTranslation()
  if (tracks.length === 0) {
    return (
      <EmptyState
        description={t("goals.campaignEvents.noneDescription")}
        testId="campaign-events-planner-none"
        title={
          tier === "event"
            ? t("goals.campaignEvents.noneAny")
            : t("goals.campaignEvents.none", {
                track: t(`goals.campaignEvents.tracks.${tier}`),
              })
        }
      />
    )
  }
  const lockedItems = tracks.reduce(
    (sum, track) => sum + track.lockedItemCount,
    0
  )
  return (
    <div className="flex flex-col gap-3">
      {lockedItems > 0 ? (
        // Locked follows event progress, which the game doesn't always sync.
        <p
          className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"
          data-testid="campaign-events-planner-locked-hint"
        >
          <LockKeyhole aria-hidden className="size-icon-xs shrink-0" />
          {t("goals.campaignEvents.lockedHint")}
          <Link
            className="font-medium text-foreground underline-offset-4 hover:underline"
            to="/my-game/campaign-events"
          >
            {t("goals.campaignEvents.updateProgress")}
          </Link>
        </p>
      ) : null}
      <EventTrackList
        goalInfoById={goalInfoById}
        projectId={projectId}
        runningEventId={runningEventId}
        tracks={tracks}
      />
    </div>
  )
}
