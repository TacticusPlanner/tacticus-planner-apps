import { LockKeyhole } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Badge } from "@workspace/ui/components/badge"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui/components/accordion"

import type {
  PlanEventTrack,
  PlanEventTrackMaterial,
} from "@/features/goal-planning"
import { numberFormat } from "@/shared/lib"
import { EntityIcon, energyIconUrl } from "@/shared/ui"

import { eventNodeNumber } from "../../model/campaign-events/event-tracks-view"
import { useEventResourceLabel } from "../../model/campaign-events/use-event-resource-label"
import { useGoalLabel } from "../../model/insights/insights-view"
import type { InsightsGoalInfo } from "../../model/insights/insights-view"
import { GoalLink } from "../insights/insights-goal-link"
import { GoalResourceDetails } from "../shared/goal-resource-details"

/**
 * The Campaign Events planner's ranked events for one track: each row says how much of the plan the
 * track drops and the energy that takes, and opens to every needed material at its cheapest node
 * there, with its energy and the goals it is for (V1's Plan › Campaign Events).
 */
export function EventTrackList({
  tracks,
  goalInfoById,
  projectId,
  runningEventId,
}: {
  tracks: readonly PlanEventTrack[]
  goalInfoById: ReadonlyMap<string, InsightsGoalInfo>
  projectId: string | null
  /** The event the game reports as running, badged on its rows. */
  runningEventId: string | null
}) {
  const { t, i18n } = useTranslation()
  const resourceLabel = useEventResourceLabel()
  const goalLabel = useGoalLabel(goalInfoById)
  const number = numberFormat(i18n.resolvedLanguage, {
    maximumFractionDigits: 0,
  })
  const percent = numberFormat(i18n.resolvedLanguage, {
    style: "percent",
    maximumFractionDigits: 0,
  })

  return (
    <section
      aria-label={t("goals.campaignEvents.listLabel")}
      data-testid="campaign-events-planner-list"
    >
      <Accordion type="multiple">
        {tracks.map((track, index) => (
          <AccordionItem
            data-testid={`campaign-events-planner-track-${track.id}`}
            key={track.id}
            value={track.id}
          >
            <AccordionTrigger className="items-center py-3 text-sm hover:no-underline">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="w-4 shrink-0 text-center text-xs text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                <EntityIcon
                  alt=""
                  className="shrink-0"
                  size="icon-lg"
                  src={track.icon}
                />
                {/* Name above the summary on a narrow row, side by side from `sm` up. */}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2">
                  <span className="flex min-w-0 items-center gap-2 sm:flex-1">
                    <span className="min-w-0 truncate font-medium">
                      {track.label}
                    </span>
                    {track.eventId === runningEventId ? (
                      <Badge
                        className="shrink-0"
                        data-testid="campaign-events-planner-running"
                      >
                        {t("goals.campaignEvents.running")}
                      </Badge>
                    ) : null}
                  </span>
                  {/* Each fact stays on one line; a narrow row wraps between them. */}
                  <span
                    className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground tabular-nums sm:shrink-0"
                    data-testid="campaign-events-planner-summary"
                  >
                    <span className="whitespace-nowrap">
                      {t("goals.insights.farmingSpotShare", {
                        share: percent.format(track.spot.coverage),
                      })}
                    </span>
                    <span aria-hidden>·</span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <EntityIcon
                        alt={t("goals.insights.energy")}
                        className="shrink-0"
                        size="icon"
                        src={energyIconUrl}
                      />
                      {number.format(track.spot.energy)}
                    </span>
                    {track.eventOnlyItemCount > 0 ? (
                      <>
                        <span aria-hidden>·</span>
                        <span className="whitespace-nowrap">
                          {t("goals.campaignEvents.eventOnlyItems", {
                            count: track.eventOnlyItemCount,
                            items: number.format(track.eventOnlyItemCount),
                          })}
                        </span>
                      </>
                    ) : null}
                    {track.lockedItemCount > 0 ? (
                      <>
                        <span aria-hidden>·</span>
                        <span className="whitespace-nowrap">
                          {t("goals.campaignEvents.lockedItems", {
                            count: track.lockedItemCount,
                            items: number.format(track.lockedItemCount),
                          })}
                        </span>
                      </>
                    ) : null}
                  </span>
                </span>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <p
                className="mb-3 text-xs text-muted-foreground"
                data-testid="campaign-events-planner-detail"
              >
                {t("goals.insights.farmingSpotDetail", {
                  count: track.spot.itemCount,
                  items: number.format(track.spot.itemCount),
                  resources: track.spot.resourceCount,
                  energy: number.format(track.spot.energy),
                  days: t("goals.insights.days", {
                    count: Math.ceil(track.spot.days),
                  }),
                })}
              </p>
              <ul className="flex flex-col divide-y">
                {track.materials.map((material) => (
                  <EventTrackMaterialRow
                    goalInfoById={goalInfoById}
                    goalLabel={goalLabel}
                    key={material.resourceId}
                    material={material}
                    number={number}
                    projectId={projectId}
                    resourceLabel={resourceLabel}
                    showTrack={track.tier === "event"}
                  />
                ))}
              </ul>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}

/** One needed material: what it is and how many, the node, the energy, and the goals it is for. */
function EventTrackMaterialRow({
  showTrack,
  material,
  goalInfoById,
  projectId,
  number,
  resourceLabel,
  goalLabel,
}: {
  /** On the whole-event view, which track the node is on. */
  showTrack: boolean
  material: PlanEventTrackMaterial
  goalInfoById: ReadonlyMap<string, InsightsGoalInfo>
  projectId: string | null
  number: ReturnType<typeof numberFormat>
  /** From the list, so the goal catalog is read once rather than per row. */
  resourceLabel: ReturnType<typeof useEventResourceLabel>
  goalLabel: ReturnType<typeof useGoalLabel>
}) {
  const { t } = useTranslation()
  const label = resourceLabel(material.resourceId)

  return (
    <li
      className="flex flex-col gap-2 py-2 text-sm"
      data-testid="campaign-events-planner-material"
    >
      <div className="flex items-center gap-3">
        <GoalResourceDetails
          label={label}
          projectId={projectId}
          resourceId={material.resourceId}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="min-w-0 truncate">
            {label}
            <span className="text-muted-foreground tabular-nums">
              {" "}
              ×{number.format(material.count)}
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {showTrack
              ? t("goals.campaignEvents.trackNode", {
                  track: t(`goals.campaignEvents.tracks.${material.tier}`),
                  node: eventNodeNumber(material),
                })
              : t("goals.campaignEvents.node", {
                  node: eventNodeNumber(material),
                })}
            {material.eventOnly ? (
              <Badge variant="outline">
                {t("goals.campaignEvents.eventOnly")}
              </Badge>
            ) : null}
            {material.reached ? null : (
              <Badge
                data-testid="campaign-events-planner-locked"
                variant="secondary"
              >
                <LockKeyhole aria-hidden />
                {t("goals.campaignEvents.locked")}
              </Badge>
            )}
          </span>
        </div>
        <span className="flex shrink-0 flex-col items-end text-xs text-muted-foreground tabular-nums">
          <span className="inline-flex items-center gap-1 text-sm text-foreground">
            <EntityIcon
              alt={t("goals.insights.energy")}
              className="shrink-0"
              size="icon"
              src={energyIconUrl}
            />
            {number.format(material.energy)}
          </span>
          {t("goals.campaignEvents.raids", {
            count: material.runs,
            raids: number.format(material.runs),
          })}
        </span>
      </div>
      {material.goalIds.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pl-11">
          {material.goalIds.map((goalId) => (
            <GoalLink
              goalId={goalId}
              info={goalInfoById.get(goalId)}
              key={goalId}
              label={goalLabel(goalId)}
            />
          ))}
        </div>
      ) : null}
    </li>
  )
}
