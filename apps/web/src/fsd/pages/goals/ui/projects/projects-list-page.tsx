import { useState } from "react"
import { useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Skeleton } from "@workspace/ui/components/skeleton"

import {
  AddGoalsToProjectSheet,
  ManageProjectsSheet,
  NewProjectButton,
  ProjectList,
  orderDefaultFirst,
  projectPortraitUnits,
  useProjectActions,
  useProjectOrder,
  useProjectReorderMode,
  useProjectsWithGoals,
  withCardProgress,
} from "@/features/project-management"
import type { ProjectCardSummary } from "@/features/project-management"
import type { ProjectSummary } from "@/entities/project"

import {
  useCreateGoalLauncher,
  MoveProjectGoalsDialog,
  moveGoalsChoices,
  useProjectCardOutlooks,
} from "@/features/goal-planning"
import { PageToolbar } from "@/shared/ui"
import { useProjectsListTutorial } from "./projects-list-page.tutorial"
import {
  ProjectsReorderMode,
  ProjectsReorderToggle,
} from "./projects-reorder-controls"

/**
 * The dedicated project-management surface (project-management spec: "The list route shows every
 * project without its goal table") - every project (including archived) as its own row with
 * inline lifecycle-action icons, a narrowed create/edit form Sheet opened via a row's Edit action
 * or the "New project" button in the page toolbar's Actions slot, and the project-specific actions (Create goal, Manage goals, Move goals…) in
 * each row's menu. No goal table, filters, or project selector here - clicking a row opens the project on
 * the Goals page (`/plan/goals?project=`).
 */
export function ProjectsListPage() {
  const { t } = useTranslation()
  useProjectsListTutorial()
  const navigate = useNavigate()
  const projectsWithGoals = useProjectsWithGoals()
  const { projectsRead: projects, goalsRead } = projectsWithGoals
  const hasProjects = projects.projects.length > 0
  // Until the projects read settles, the page shows its intro and placeholder rows rather than the
  // empty state, so the intro (the page's LCP text) paints at once and the list fills in below it
  // without the empty card swapping out (web vitals plan item 10).
  const projectsPending = projects.loading && !hasProjects
  const listShown = hasProjects || projectsPending
  const [sheetOpen, setSheetOpen] = useState(false)
  const [archivedOpen, setArchivedOpen] = useState(false)
  const [sheetProject, setSheetProject] = useState<ProjectSummary | undefined>(
    undefined
  )
  // The row whose Manage goals (bulk membership) sheet is open; one sheet for the whole page.
  const [manageGoalsProject, setManageGoalsProject] = useState<
    ProjectSummary | undefined
  >(undefined)
  const projectActions = useProjectActions()
  // Move a live project from its menu, or drag it in the reorder mode (project-order); Default stays first.
  const projectOrder = useProjectOrder()
  const launchCreateGoal = useCreateGoalLauncher()
  const createGoalIn = (project: ProjectSummary) =>
    launchCreateGoal({ projectIds: [project.projectId] })
  const available = orderDefaultFirst(projects.projects)
  const archived = projects.projects.filter(
    (project) => project.status === "Archived"
  )
  const reorderMode = useProjectReorderMode(available)
  // Counts come from the goals list joined by each project's `goalIds` (no per-project read); one
  // goals-list failure makes every summary unavailable with one retry.
  const summaryProjects = projectsWithGoals.projects.filter(
    (project) => project.status !== "Archived" || archivedOpen
  )
  // Every live card's status line and targeted cards' fit counts, from the one global-plan run.
  const { fitCounts, progress } = useProjectCardOutlooks(projects.projects)
  const summaries = new Map<string, ProjectCardSummary>()
  for (const project of summaryProjects) {
    if (goalsRead.loading) {
      summaries.set(project.projectId, { status: "loading" })
      continue
    }
    if (goalsRead.isError) {
      summaries.set(project.projectId, {
        status: "error",
        retry: goalsRead.retry,
      })
      continue
    }
    const members = project.goals
    const units = new Set(
      members
        .filter((goal) => goal.status === "Active" || goal.status === "Paused")
        .map((goal) => `${goal.entityType}:${goal.entityId}`)
    ).size
    summaries.set(project.projectId, {
      status: "success",
      units,
      goals: members.length,
      portraitUnits: projectPortraitUnits(members),
    })
  }
  const cardSummaries = withCardProgress(summaries, progress)

  // Move goals… (project-goal-moves): offered on live projects holding in-flight goals, disabled when
  // no placement would change the order. The dialog is one for the whole page and stays open while
  // its move saves.
  const [moveGoalsProject, setMoveGoalsProject] = useState<
    ProjectSummary | undefined
  >(undefined)
  const allGoals = [...goalsRead.goalsById.values()]
  const moveGoals = new Map<string, "enabled" | "disabled">()
  if (!goalsRead.loading && !goalsRead.isError) {
    for (const project of projectsWithGoals.projects) {
      if (project.status === "Archived") continue
      const choices = moveGoalsChoices(
        project.projectId,
        projects.projects,
        allGoals
      )
      if (choices.movedIds.length === 0) continue
      moveGoals.set(
        project.projectId,
        !choices.topChanges && choices.references.length === 0
          ? "disabled"
          : "enabled"
      )
    }
  }

  const openNewProject = () => {
    setSheetProject(undefined)
    setSheetOpen(true)
  }
  const openEditProject = (project: ProjectSummary) => {
    setSheetProject(project)
    setSheetOpen(true)
  }
  const openProjectOnGoals = (project: ProjectSummary) => {
    void navigate(`/plan/goals?project=${project.projectId}`)
  }

  return (
    <div className="flex flex-col gap-6" data-testid="projects-page">
      {/* The page toolbar (ui-style-guide rule 2): nothing to find or view, so only the Actions
          slot, with New project. */}
      <PageToolbar
        actions={
          <>
            {listShown ? (
              <ProjectsReorderToggle
                loading={projectsPending}
                mode={reorderMode}
              />
            ) : null}
            <NewProjectButton onClick={openNewProject} />
          </>
        }
        testId="projects-toolbar"
      />
      {listShown ? (
        <div className="grid gap-8">
          {/* Static page copy, not a tooltip or a dismissible callout: the question it answers is
              asked on arrival, and a dismissed callout stops answering it for exactly the people who
              dismissed it too early. The empty dashboard carries its own wording instead, so this
              renders only when there is at least one project. */}
          <p
            className="text-sm text-muted-foreground"
            data-testid="projects-page-intro"
          >
            {t("goals.project.dashboardIntro")}
          </p>
          {projectsPending ? (
            <div
              className="grid gap-3"
              data-testid="projects-page-loading"
              role="status"
            >
              <span className="sr-only">{t("common.loading")}</span>
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : reorderMode.active ? (
            <ProjectsReorderMode
              onDone={reorderMode.exit}
              onReorder={projectOrder.reorder}
              pending={projectOrder.pending}
              projects={available}
            />
          ) : (
            <ProjectList
              actions={projectActions}
              onCreateGoal={createGoalIn}
              onEdit={openEditProject}
              moveGoals={moveGoals}
              onManageGoals={setManageGoalsProject}
              onMoveGoals={setMoveGoalsProject}
              onSelect={openProjectOnGoals}
              projects={available}
              reorder={{
                onReorder: projectOrder.reorder,
                pending: projectOrder.pending,
              }}
              summaries={cardSummaries}
              fitCounts={fitCounts}
            />
          )}
          {archived.length > 0 && !reorderMode.active ? (
            <details
              onToggle={(event) => setArchivedOpen(event.currentTarget.open)}
              open={archivedOpen}
            >
              <summary className="cursor-pointer text-lg font-semibold">
                {t("goals.project.archivedProjects", {
                  count: archived.length,
                })}
              </summary>
              <div className="mt-3">
                <ProjectList
                  actions={projectActions}
                  onEdit={openEditProject}
                  onSelect={openProjectOnGoals}
                  projects={archived}
                  summaries={summaries}
                />
              </div>
            </details>
          ) : null}
        </div>
      ) : (
        <Card data-testid="projects-page-empty">
          <CardHeader>
            <CardTitle>{t("goals.project.noProjectTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {t("goals.project.noProjectDescription")}
          </CardContent>
        </Card>
      )}

      <ManageProjectsSheet
        actions={projectActions}
        onOpenChange={setSheetOpen}
        open={sheetOpen}
        project={sheetProject}
      />
      {moveGoalsProject ? (
        <MoveProjectGoalsDialog
          goals={allGoals}
          onOpenChange={(open) => {
            if (!open) setMoveGoalsProject(undefined)
          }}
          project={moveGoalsProject}
          projects={projects.projects}
        />
      ) : null}
      {manageGoalsProject ? (
        <AddGoalsToProjectSheet
          onCreateGoal={() => createGoalIn(manageGoalsProject)}
          onOpenChange={(open) => {
            if (!open) setManageGoalsProject(undefined)
          }}
          open
          project={manageGoalsProject}
        />
      ) : null}
    </div>
  )
}
