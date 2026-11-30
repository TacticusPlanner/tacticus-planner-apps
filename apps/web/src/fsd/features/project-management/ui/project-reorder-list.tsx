import { useTranslation } from "react-i18next"
import { GripVertical } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { cn } from "@workspace/ui/lib/utils"

import { ProjectColorDot } from "@/entities/project"
import type { ProjectSummary } from "@/entities/project"
import { SortableList } from "@/shared/ui"
import { reorderableProjectIds } from "../model/project-order"

/**
 * The Projects page's reorder mode (project-order): compact drag-only cards, the whole card being the
 * drag surface (a press and hold on touch, so a swipe still scrolls). The Default project is shown
 * first and fixed; archived projects aren't listed. Each drop saves at once through `onReorder`.
 */
export function ProjectReorderList({
  projects,
  onReorder,
  pending,
}: {
  projects: readonly ProjectSummary[]
  /** Saves the new order of the orderable projects (`useProjectOrder().reorder`). */
  onReorder: (orderedIds: string[]) => void
  /** While a reorder saves, drops are ignored. */
  pending: boolean
}) {
  const { t } = useTranslation()
  const orderable = new Set(reorderableProjectIds(projects))
  const fixed = projects.filter(
    (project) => project.isDefault && project.status !== "Archived"
  )
  const items = projects.filter((project) => orderable.has(project.projectId))

  return (
    <ul
      className="flex max-w-2xl flex-col gap-2"
      data-testid="project-reorder-list"
    >
      {fixed.map((project) => (
        <li
          className={cn(CARD_CLASS, "border-dashed text-muted-foreground")}
          data-testid={`project-reorder-fixed-${project.projectId}`}
          key={project.projectId}
        >
          {/* The grip's footprint, so every name lines up. */}
          <span aria-hidden className="size-icon shrink-0" />
          <ProjectColorDot color={project.color} />
          <span className="min-w-0 flex-1 truncate">{project.name}</span>
          <Badge variant="secondary">{t("goals.project.defaultBadge")}</Badge>
        </li>
      ))}
      <SortableList
        disabled={pending}
        getId={(project) => project.projectId}
        getLabel={(projectId) =>
          items.find((project) => project.projectId === projectId)?.name ?? ""
        }
        items={items}
        onReorder={(ids) => onReorder(ids)}
        pressToDrag
        renderItem={(project, sortable) => (
          <li
            className="data-dragging:relative data-dragging:z-10"
            data-dragging={sortable.isDragging || undefined}
            key={project.projectId}
            ref={sortable.setNodeRef}
            style={sortable.style}
          >
            <div
              {...sortable.dragHandle.attributes}
              {...sortable.dragHandle.listeners}
              className={cn(
                CARD_CLASS,
                "cursor-grab touch-manipulation bg-card outline-none select-none [-webkit-touch-callout:none] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing",
                sortable.isDragging && "border-ring shadow-lg"
              )}
              data-testid={`project-reorder-card-${project.projectId}`}
              ref={sortable.dragHandle.ref}
            >
              <GripVertical
                aria-hidden
                className="size-icon shrink-0 text-muted-foreground"
              />
              <ProjectColorDot color={project.color} />
              <span className="min-w-0 flex-1 truncate font-medium">
                {project.name}
              </span>
            </div>
          </li>
        )}
      />
    </ul>
  )
}

const CARD_CLASS = "flex min-h-12 items-center gap-3 rounded-2xl border p-3"
