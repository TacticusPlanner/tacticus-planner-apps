import { useTranslation } from "react-i18next"
import { Badge } from "@workspace/ui/components/badge"
import { Check } from "lucide-react"
import { cn } from "@workspace/ui/lib/utils"

import { MIN_TEAM_MEMBERS, useObjectiveLabel } from "@/entities/legendary-event"
import { ObjectiveIcon } from "@/shared/ui"
import type { LegendaryEventLane } from "@/entities/legendary-event"
import { numberFormat } from "@/shared/lib"

import type { ClearDepthSummary } from "../model/clear-depth-display"

/**
 * The editor footer's read-only summary (design D2): the member count ("n/5 · at least 3" for one
 * or two members, with the minimum message Save is described by), the covered objectives as compact chips
 * (one already cleared in every battle 1..`clearedThrough` carries a cleared mark) and the clear
 * depth (the value, the estimate marked "estimated", or not set). It reads the same draft as the
 * body; the depth stepper stays in the body.
 */
export function TeamEditorSummary({
  memberCount,
  checkedObjectives,
  depth,
  needsMembersId,
  clearedIndexes = [],
  clearedThrough = null,
}: {
  memberCount: number
  /** The checked objectives, in catalog `index` order. */
  checkedObjectives: readonly LegendaryEventLane["unitsRestrictions"][number][]
  depth: ClearDepthSummary
  /** The id of the minimum message, which Save is described by. */
  needsMembersId: string
  /** The covered objectives already cleared through `clearedThrough`. */
  clearedIndexes?: readonly number[]
  /** The depth the cleared marks read; null shows none. */
  clearedThrough?: number | null
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const number = numberFormat(i18n.language)
  const needsMembers = memberCount < MIN_TEAM_MEMBERS
  return (
    <div
      aria-label={t("teams.editor.footer.summary")}
      // Wraps onto a second row when it doesn't fit, so no part is cut off (LE audit 2, D1).
      className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-sm max-md:basis-full"
      data-testid="team-editor-summary"
      role="group"
    >
      <Badge
        className="shrink-0 tabular-nums"
        data-testid="team-editor-summary-count"
        variant="outline"
      >
        {/* The minimum shows once a member is picked, not on an empty team (audit D2). */}
        {needsMembers && memberCount > 0
          ? t("teams.picker.countBelowMinimum", {
              members: memberCount,
              min: MIN_TEAM_MEMBERS,
            })
          : t("teams.picker.count", {
              members: memberCount,
            })}
      </Badge>
      <ul
        aria-label={t("teams.editor.coverage")}
        className="flex min-w-0 flex-wrap items-center gap-1"
        data-testid="team-editor-summary-coverage"
      >
        {checkedObjectives.length === 0 ? (
          <li className="text-xs whitespace-nowrap text-muted-foreground">
            {t("teams.editor.footer.noCoverage")}
          </li>
        ) : (
          checkedObjectives.map((objective) => {
            const { label, icon } = objectiveLabel(objective)
            const cleared =
              clearedThrough !== null &&
              clearedIndexes.includes(objective.index)
            return (
              <Badge
                asChild
                className="border-primary/60 bg-primary/10"
                key={objective.index}
                variant="outline"
              >
                <li
                  data-cleared={cleared ? "true" : undefined}
                  data-index={objective.index}
                  data-testid="team-editor-summary-objective"
                >
                  <ObjectiveIcon className="size-icon-sm" icon={icon} />
                  <span data-testid="team-editor-summary-objective-label">
                    {label}
                  </span>
                  {cleared ? (
                    <>
                      <Check
                        aria-hidden
                        className="size-icon-sm shrink-0 text-muted-foreground"
                        data-testid="team-editor-summary-objective-cleared"
                      />
                      <span className="sr-only">
                        {t("teams.clearedThrough", { battle: clearedThrough })}
                      </span>
                    </>
                  ) : null}
                </li>
              </Badge>
            )
          })
        )}
      </ul>
      <span
        className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums"
        data-estimated={depth.kind === "estimate" ? "true" : undefined}
        data-testid="team-editor-summary-depth"
      >
        {depth.kind === "unset"
          ? t("teams.editor.footer.depthUnset")
          : t(
              depth.kind === "estimate"
                ? "teams.editor.footer.depthEstimated"
                : "teams.editor.footer.depth",
              { depth: number.format(depth.depth) }
            )}
      </span>
      {needsMembers ? (
        <p
          // On phones the count badge already says "at least 3", and an empty team needs no
          // warning yet; the sentence stays for screen readers (Save is described by it).
          className={cn(
            "w-full text-sm text-muted-foreground max-md:sr-only",
            memberCount === 0 && "sr-only"
          )}
          data-testid="team-editor-needs-members"
          id={needsMembersId}
        >
          {t("teams.editor.needsMembers", { min: MIN_TEAM_MEMBERS })}
        </p>
      ) : null}
    </div>
  )
}
