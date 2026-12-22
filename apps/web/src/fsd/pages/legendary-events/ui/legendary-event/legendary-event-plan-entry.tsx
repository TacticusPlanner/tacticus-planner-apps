import { useRef, useState } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { FolderOpen, MoreHorizontal, Share2, Sparkles, Tag } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { useEventProjects } from "@/features/project-management"

import { offersPath } from "@/shared/ui"

import { hasEventPlan } from "../../model/legendary-event/legendary-event-plan-entry.model"
import { ShareImageDialog } from "./share/share-image-dialog"
import type { ShareImageSource } from "./share/share-image-dialog"

/**
 * The event page's one action row above the tabs (ui-style-guide rule 2, audit E1): the plan
 * wizard button — a primary **Plan this event** until the event has a plan (`hasEventPlan`), then a
 * secondary **Refine plan** — and one "More actions" menu holding Share image (once there is
 * progress or a team to show) and the linked projects ("Go to Projects" while none is linked).
 * `showButton` is false where the wizard is unavailable (signed out, archived); `share` is
 * undefined while there is nothing to share.
 */
export function LegendaryEventPlanEntry({
  eventId,
  teams,
  showButton,
  share,
  compact = false,
}: {
  /** An icon button for the plan wizard (its name as the accessible label), for the phone tab
   *  strip (LE audit 4, R1). */
  compact?: boolean
  eventId: string
  teams: readonly { laneId: LegendaryEventLaneId }[] | undefined
  showButton: boolean
  share?: ShareImageSource
}) {
  const { t } = useTranslation("legendaryEvents")
  const { t: tCommon } = useTranslation()
  const projects = useEventProjects(eventId)
  const [sharing, setSharing] = useState(false)
  // The Share image item is gone once the menu closes, so the dialog hands focus back to the
  // More actions button (ui-style-guide rule 8).
  const moreRef = useRef<HTMLButtonElement>(null)
  const planned = hasEventPlan(
    teams,
    projects.status === "ready" ? projects.projects.length : undefined
  )
  const projectItems =
    projects.status === "ready"
      ? projects.projects.length === 0
        ? [
            <DropdownMenuItem asChild key="projects">
              <Link data-testid="event-projects-open" to="/plan/projects">
                <FolderOpen />
                {tCommon("goals.project.eventOpenProjects")}
              </Link>
            </DropdownMenuItem>,
          ]
        : projects.projects.map(({ project, goals }) => (
            <DropdownMenuItem asChild key={project.projectId}>
              <Link
                data-testid="event-project"
                to={`/plan/goals?project=${project.projectId}`}
              >
                <FolderOpen />
                {/* An action first, the project as its second line (LE audit 3, D5). */}
                <span className="flex min-w-0 flex-col">
                  <span>{tCommon("goals.project.eventOpenProject")}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {goals === null
                      ? project.name
                      : tCommon("goals.project.eventProjectGoals", {
                          name: project.name,
                          count: goals,
                        })}
                  </span>
                </span>
              </Link>
            </DropdownMenuItem>
          ))
      : []
  return (
    <div
      className="flex items-center justify-end gap-2"
      data-testid="legendary-event-actions"
    >
      {showButton && compact ? (
        // Icon-only on the phone tab strip: IconButton names it and shows that name as a tooltip
        // (ui-style-guide rules 8, 14); `asChild` keeps the link's long-press menu.
        <IconButton
          asChild
          data-planned={planned}
          data-testid="legendary-event-plan-wizard"
          label={t(planned ? "planWizard.refine" : "planWizard.open")}
          variant={planned ? "outline" : "default"}
        >
          <Link to={`/legendary-events/${eventId}/plan/edit?from=overview`}>
            <Sparkles aria-hidden="true" />
          </Link>
        </IconButton>
      ) : null}
      {showButton && !compact ? (
        <Button
          asChild
          data-planned={planned}
          data-testid="legendary-event-plan-wizard"
          variant={planned ? "outline" : "default"}
        >
          <Link to={`/legendary-events/${eventId}/plan/edit?from=overview`}>
            <Sparkles aria-hidden="true" />
            {t(planned ? "planWizard.refine" : "planWizard.open")}
          </Link>
        </Button>
      ) : null}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={t("actions.more")}
            ref={moreRef}
            size="icon"
            variant="outline"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {share ? (
            <DropdownMenuItem
              data-testid="legendary-event-share-image"
              onSelect={() => setSharing(true)}
            >
              <Share2 />
              {t("share.button")}
            </DropdownMenuItem>
          ) : null}
          {projectItems}
          <DropdownMenuItem asChild>
            <Link to={offersPath({ event: "legendaryEvent" })}>
              <Tag />
              {tCommon("offersLink")}
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {sharing && share ? (
        <ShareImageDialog
          {...share}
          onClose={() => setSharing(false)}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            moreRef.current?.focus()
          }}
        />
      ) : null}
    </div>
  )
}
