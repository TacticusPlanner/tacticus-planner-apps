import { useState } from "react"
import type { SubmitEvent } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Field, FieldLabel } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"

import {
  isProjectNameValid,
  pickNewProjectColor,
  useProjects,
} from "@/entities/project"
import type { ProjectSummary } from "@/entities/project"
import {
  InfoPopover,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  SegmentedControl,
} from "@/shared/ui"
import { useEventTargetOptions } from "../model/event-target-options"
import type { useProjectActions } from "../model/use-project-actions"
import { ProjectColorPicker } from "./project-color-picker"
import { ProjectTargetField } from "./project-target-field"

/**
 * The create/edit form for a project, in a form-width dialog (a bottom sheet on phones) with Cancel
 * and Create/Save (ui-style-guide rule 8: a plain form is a dialog, not a side sheet). Narrowed from its previous shape, which combined this form with an
 * embedded project list/selection; that list now lives permanently on the Projects page itself (see
 * `ProjectList`). `project` undefined means "New project" (blank form); a `ProjectSummary` means
 * "Edit" (pre-filled). Submitting saves the change and closes the Sheet either way. Lifecycle
 * actions (Make current/Archive/Restore) are no longer available here - they moved to each project
 * list row.
 */
export function ManageProjectsSheet({
  open,
  onOpenChange,
  project,
  actions,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: ProjectSummary | undefined
  actions: ReturnType<typeof useProjectActions>
  /** Called with the newly created project instead of the default close-only behavior, when this
   *  Sheet is opened in create mode (`project` undefined) by a caller that needs the result — e.g.
   *  the goal row's "Move to project" flow, moving the goal into the project once it exists
   *  (`rework-goal-project-move-action`). Ignored while editing an existing project. */
  onCreated?: (project: ProjectSummary) => void
}) {
  const { t } = useTranslation()

  return (
    <ResponsiveDialog
      data-testid="manage-projects-sheet"
      open={open}
      onOpenChange={onOpenChange}
      width="form"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>
          {project
            ? t("goals.project.editTitle")
            : t("goals.project.newProjectTitle")}
        </ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {t("goals.project.formDescription")}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>

      {/* Unmounted while closed and keyed by the target project (or "new") - so every time it
            opens, local form state starts fresh from the current `project` prop rather than
            needing an effect to resync state that a previous open may have left behind. */}
      {open ? (
        <ProjectForm
          actions={actions}
          key={project?.projectId ?? "new"}
          onCancel={() => onOpenChange(false)}
          onSaved={(created) => {
            if (created && !project && onCreated) {
              onCreated(created)
            } else {
              onOpenChange(false)
            }
          }}
          project={project}
        />
      ) : null}
    </ResponsiveDialog>
  )
}

function ProjectForm({
  project,
  actions,
  onSaved,
  onCancel,
}: {
  project: ProjectSummary | undefined
  actions: ReturnType<typeof useProjectActions>
  onSaved: (created: ProjectSummary | null) => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(project?.name ?? "")
  const [description, setDescription] = useState(project?.description ?? "")
  const { projects } = useProjects()
  // A new project starts with an unused preset, picked once so the swatch holds still; an existing
  // project keeps its saved color, including none.
  const [color, setColor] = useState(() =>
    project
      ? (project.color ?? "")
      : pickNewProjectColor(projects.map((existing) => existing.color))
  )
  const [targetEventId, setTargetEventId] = useState(
    project?.target?.eventId ?? null
  )
  const [raidOrder, setRaidOrder] = useState<ProjectSummary["raidOrder"]>(
    project?.raidOrder ?? "Account"
  )
  const targetOptions = useEventTargetOptions()

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (!isProjectNameValid(name)) return
    const trimmedName = name.trim()
    const trimmedDescription = description.trim() || null
    const trimmedColor = color.trim() || null
    const target =
      targetEventId === null || project?.isDefault
        ? null
        : project?.target?.eventId === targetEventId
          ? project.target
          : // A new event drops the old target's run and points (the plan wizard sets them).
            {
              kind: "legendaryEvent" as const,
              eventId: targetEventId,
              run: null,
              points: null,
            }

    if (project) {
      void actions
        .save(project, {
          ...project,
          name: trimmedName,
          description: trimmedDescription,
          color: trimmedColor,
          target,
          raidOrder,
        })
        .then((ok) => ok && onSaved(null))
      return
    }
    void actions
      .create(trimmedName, trimmedDescription, trimmedColor, target, raidOrder)
      .then((created) => created && onSaved(created))
  }

  return (
    <>
      <ResponsiveDialogBody>
        <form
          className="grid content-start gap-4"
          id="manage-project-form"
          onSubmit={submit}
        >
          <Field>
            <FieldLabel htmlFor="project-name">
              {t("goals.project.name")}
            </FieldLabel>
            <Input
              id="project-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="project-description">
              {t("goals.project.description")}
            </FieldLabel>
            <Input
              id="project-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="project-color">
              {t("goals.project.color")}
            </FieldLabel>
            <ProjectColorPicker onChange={setColor} value={color} />
            <Input
              aria-label={t("goals.project.color")}
              id="project-color"
              placeholder="#6366f1"
              value={color}
              onChange={(event) => setColor(event.target.value)}
            />
          </Field>
          {project?.isDefault ? null : (
            <ProjectTargetField
              onChange={setTargetEventId}
              options={targetOptions}
              value={targetEventId}
            />
          )}
          <div className="flex flex-col gap-2">
            <SegmentedControl
              label={t("goals.project.raidOrder")}
              onValueChange={setRaidOrder}
              options={[
                {
                  value: "Account",
                  label: t("goals.project.raidOrderAccount"),
                },
                {
                  value: "ByPriority",
                  label: t("goals.planningSettings.raidOrderByPriority"),
                },
                {
                  value: "Combined",
                  label: t("goals.planningSettings.raidOrderCombined"),
                },
              ]}
              stacked
              testId="project-raid-order"
              value={raidOrder}
            />
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              {t(`goals.project.raidOrder${raidOrder}Hint`)}
              {raidOrder === "Account" ? null : (
                <InfoPopover
                  data-testid="project-raid-order-info"
                  label={t("goals.project.raidOrderInfo")}
                >
                  {raidOrder === "Combined" ? (
                    <p>{t("goals.project.raidOrderTurn")}</p>
                  ) : null}
                  <p>{t("goals.project.raidOrderShared")}</p>
                </InfoPopover>
              )}
            </p>
          </div>
        </form>
      </ResponsiveDialogBody>

      <ResponsiveDialogFooter>
        <Button onClick={onCancel} type="button" variant="outline">
          {t("goals.project.cancel")}
        </Button>
        <Button
          disabled={!isProjectNameValid(name) || actions.pending}
          form="manage-project-form"
          type="submit"
        >
          {project ? t("goals.project.save") : t("goals.project.create")}
        </Button>
      </ResponsiveDialogFooter>
    </>
  )
}
