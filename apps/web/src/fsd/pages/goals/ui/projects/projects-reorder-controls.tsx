import { useTranslation } from "react-i18next"
import { ArrowUpDown } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { ProjectReorderList } from "@/features/project-management"
import type { useProjectReorderMode } from "@/features/project-management"
import type { ProjectSummary } from "@/entities/project"
import { MobileReorderBar } from "@/features/goal-planning"

/** The toolbar's "Reorder" / "Done" button that turns the Projects page's reorder mode on and off
 *  (project-order), on every screen size. */
export function ProjectsReorderToggle({
  mode,
  loading,
}: {
  mode: Pick<
    ReturnType<typeof useProjectReorderMode>,
    "active" | "available" | "toggle"
  >
  /** Rendered but disabled (rather than absent) while projects load or fewer than two can be ordered,
   *  so the toolbar doesn't shift. */
  loading: boolean
}) {
  const { t } = useTranslation()
  return (
    // The label says the mode ("Reorder" / "Done"), so no aria-pressed as well.
    <Button
      data-testid="projects-reorder-toggle"
      disabled={loading || !mode.available}
      onClick={mode.toggle}
      variant={mode.active ? "default" : "outline"}
    >
      <ArrowUpDown data-icon="inline-start" />
      {mode.active
        ? t("goals.project.reorderDone")
        : t("goals.project.reorderGoals")}
    </Button>
  )
}

/** The page's reorder mode in place of the project list: the drag cards, with the drag hint above them
 *  on desktop and, on mobile, in a Done bar pinned to the bottom so it stays in reach while dragging. */
export function ProjectsReorderMode({
  projects,
  onReorder,
  pending,
  onDone,
}: {
  projects: readonly ProjectSummary[]
  onReorder: (orderedIds: string[]) => void
  pending: boolean
  onDone: () => void
}) {
  const { t } = useTranslation()
  const isMobile = useIsMobile()
  return (
    <div className="grid gap-3" data-testid="projects-reorder-mode">
      {isMobile ? null : <ProjectsReorderStatus pending={pending} />}
      <ProjectReorderList
        onReorder={onReorder}
        pending={pending}
        projects={projects}
      />
      {isMobile ? (
        <MobileReorderBar
          hint={t("goals.project.reorderHintTouch")}
          onDone={onDone}
          pending={pending}
        />
      ) : null}
    </div>
  )
}

/** The drag hint above the reorder list on desktop, which turns into "Saving order…" while a drop
 *  saves. A polite live region. */
function ProjectsReorderStatus({ pending }: { pending: boolean }) {
  const { t } = useTranslation()
  return (
    <p
      className="flex items-center gap-2 text-sm text-muted-foreground"
      data-testid="projects-reorder-status"
      role="status"
    >
      {pending ? (
        <>
          <Spinner aria-hidden />
          {t("goals.order.saving")}
        </>
      ) : (
        t("goals.project.reorderHint")
      )}
    </p>
  )
}
