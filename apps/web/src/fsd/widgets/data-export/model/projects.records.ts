import type { ProjectSummary } from "@/entities/project"

export type ExportProject = {
  projectId: string
  name: string
  description: string | null
  color: string | null
  status: ProjectSummary["status"]
  isDefault: boolean
  /** What the project is planned for (an event), or null. */
  target: { kind: string; eventId: string } | null
  goalCount: number
  goalIds: string[]
  createdAt: string
  updatedAt: string
}

/** The Projects section, in the planner's own order (the Default project first). */
export function buildProjects(
  projects: readonly ProjectSummary[]
): ExportProject[] {
  return projects.map((project) => ({
    projectId: project.projectId,
    name: project.name,
    description: project.description,
    color: project.color,
    status: project.status,
    isDefault: project.isDefault,
    target: project.target
      ? { kind: project.target.kind, eventId: project.target.eventId }
      : null,
    goalCount: project.goalIds.length,
    goalIds: [...project.goalIds],
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  }))
}
