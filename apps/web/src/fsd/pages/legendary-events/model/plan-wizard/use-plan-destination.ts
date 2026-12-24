import { useState } from "react"
import { useTranslation } from "react-i18next"

import type { AscensionStep } from "@/entities/legendary-event"
import { isProjectNameValid, useProjects } from "@/entities/project"
import { linkedEventProjects } from "@/features/project-management"

import type { PlanDestination } from "./plan-create"
import type { PlanSource } from "./use-plan-source"

/** The New project choice in the destination select. */
export const NEW_PROJECT = "new"

/** The destination select: the event's active linked projects and the one chosen, `NEW_PROJECT` for a
 *  new one. Apart from `usePlanDestination`, because the draft's dates need the choice and the new
 *  project's name needs the draft. */
export function useDestinationChoice(
  source: Extract<PlanSource, { status: "ready" }>
) {
  const { projects, loading } = useProjects()
  // Most recently updated first: the default destination.
  const linked = linkedEventProjects(projects, source.event.id).active.toSorted(
    (a, b) => b.updatedAt.localeCompare(a.updatedAt)
  )
  const [choice, select] = useState<string | null>(null)
  const selected = choice ?? linked[0]?.projectId ?? NEW_PROJECT
  return {
    linked,
    loading,
    selected,
    projectId: selected === NEW_PROJECT ? null : selected,
    select,
  }
}

/**
 * Where Create files the goals (spec: an existing project targeting the event, or a new one): the
 * event's first active linked project by default, else a new project named after the event and
 * the target. `value` is null while the projects load or the new name is invalid.
 */
export function usePlanDestination(
  source: Extract<PlanSource, { status: "ready" }>,
  target: AscensionStep | null,
  choice: ReturnType<typeof useDestinationChoice>
) {
  const { t } = useTranslation("legendaryEvents")
  const { linked, loading, projectId } = choice
  const [name, setName] = useState<string | null>(null)
  const defaultName = t("planWizard.review.newProjectName", {
    name: source.inputs.nameOf(source.event.id),
    step: target ? t(`outlook.steps.${target}`) : "",
  })
  const newName = name ?? defaultName

  let value: PlanDestination | null = null
  if (!loading) {
    if (projectId !== null) {
      value = {
        kind: "existing",
        projectId,
        goalIds:
          linked.find((project) => project.projectId === projectId)?.goalIds ??
          [],
      }
    } else if (isProjectNameValid(newName)) {
      value = { kind: "new", name: newName.trim() }
    }
  }
  return { ...choice, newName, value, rename: setName }
}

export type PlanDestinationState = ReturnType<typeof usePlanDestination>
