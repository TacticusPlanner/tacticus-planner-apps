import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { projectScopedPath } from "@/entities/project"
import type { ProjectSummary } from "@/entities/project"
import { useDateLocale } from "@/shared/lib"

import { completionText, remainingText } from "../model/project-status-text"
import { ProjectDeadlineChip } from "./project-deadline-chip"
import { ProjectFitCount } from "./project-fit-count"
import type { ProjectCardFitCount } from "./project-fit-count"
import type { ProjectCardStatus } from "./project-row"

/**
 * A live project card's status line (project-management: "Every live project card shows the same
 * facts"), each fact only when it applies: the deadline chip, the fit count, "Done by" (or "No
 * date") with its day count and the unestimated count, "2 of 5 reached", and "1 blocked" linking
 * to those goals. Beneath it, the energy and upgrades left with a "Project summary" link to Insights
 * scoped to the project. Home's condensed row has its own one-line version (`ProjectSummaryRow`).
 */
export function ProjectStatusLine({
  project,
  progress,
  fitCount,
  totalGoals,
}: {
  project: Pick<ProjectSummary, "projectId" | "name" | "target">
  progress: ProjectCardStatus | undefined
  fitCount: ProjectCardFitCount | undefined
  totalGoals: number
}) {
  const { t, i18n } = useTranslation()
  const dateLocale = useDateLocale()
  if (!project.target && !progress) return null
  const ready = progress?.status === "ready" ? progress : null
  const completion = ready?.completion
  const remaining = totalGoals > 0 ? ready?.remaining : null

  return (
    <>
      <div
        className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
        data-testid={`project-status-${project.projectId}`}
      >
        {project.target ? (
          <ProjectDeadlineChip
            link
            project={project}
            testId="project-deadline-chip"
          />
        ) : null}
        {project.target && fitCount ? (
          <ProjectFitCount count={fitCount} />
        ) : null}
        {progress?.status === "loading" ? (
          <Skeleton className="h-4 w-32" data-testid="project-status-loading" />
        ) : null}
        {completion && totalGoals > 0 ? (
          <span data-testid="project-status-completion">
            {completionText(t, completion, dateLocale)}
          </span>
        ) : null}
        {ready && totalGoals > 0 ? (
          <span data-testid="project-status-reached">
            {t("goals.project.reachedOf", {
              count: ready.reached,
              total: totalGoals,
            })}
          </span>
        ) : null}
        {ready && ready.blocked > 0 ? (
          <Link
            aria-label={t("goals.project.blockedLinkLabel", {
              count: ready.blocked,
              name: project.name,
            })}
            className="text-warning-foreground underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            data-testid="project-status-blocked"
            to={`/plan/goals?project=${project.projectId}&status=blocked`}
          >
            {t("goals.project.blockedLink", { count: ready.blocked })}
          </Link>
        ) : null}
      </div>
      {remaining ? (
        <div
          className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
          data-testid={`project-remaining-${project.projectId}`}
        >
          <span>{remainingText(t, remaining, i18n.resolvedLanguage)}</span>
          <Link
            aria-label={t("goals.project.summaryLinkLabel", {
              name: project.name,
            })}
            className="text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            to={projectScopedPath("/plan/insights", project.projectId)}
          >
            {t("goals.project.summaryLink")}
          </Link>
        </div>
      ) : null}
    </>
  )
}
