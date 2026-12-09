import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import { ObjectiveIcon } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import {
  isRestrictingObjective,
  objectiveIcon,
} from "../model/quest-objectives"
import type { QuestObjectiveBadge } from "../model/quest-team"
import { useObjectiveWording } from "../model/use-objective-wording"
import type { Objective } from "../model/use-objective-wording"

/**
 * A battle's bonus objectives as chips with their score, each with the objective's icon as Legendary
 * Events draw it (a red X badge for "not", "≤" / "≥" for a hits bound). Lineup restrictions also
 * carry accessible text, so the distinction never rests on colour. `compact` is the battle-row form:
 * the icon and score only (the words in a tooltip and for screen readers), so two objectives fit a
 * phone row without cutting their text; the battle's detail spells them out.
 */
export function ObjectiveChips({
  objectives,
  compact = false,
  iconOnly = false,
  badges,
  heroName = "",
}: {
  objectives: readonly Objective[]
  compact?: boolean
  /** With `compact`: the icon alone (the score in the tooltip), for a phone battle row on one line. */
  iconOnly?: boolean
  /** Whether the suggested team meets each objective, in `objectives` order. */
  badges?: readonly QuestObjectiveBadge[]
  heroName?: string
}) {
  const { t, i18n } = useTranslation("quest")
  const word = useObjectiveWording()
  const number = numberFormat(i18n.language)
  if (objectives.length === 0) return null
  return (
    <ul
      className={cn(
        "flex min-w-0 flex-wrap gap-1.5",
        compact && "gap-1",
        iconOnly && "flex-nowrap"
      )}
      data-testid="quest-objective-chips"
    >
      {objectives.map((objective, index) => {
        const restriction = isRestrictingObjective(objective.type)
        const icon = objectiveIcon(objective)
        const badge = badges?.[index]
        const score = number.format(objective.score)
        const badgeText = (() => {
          switch (badge?.kind) {
            case "met":
              return t("team.badge.met")
            case "unreachable":
              return t("team.badge.unreachable", {
                reason: word.reason(objective, heroName),
                score,
              })
            case "noEligible":
              return t("team.badge.noEligible")
            case "dependsOnPlay":
              return t("team.badge.dependsOnPlay")
            default:
              return null
          }
        })()
        const text = t("objectives.chip", { text: word(objective), score })
        if (compact) {
          return (
            <li
              className={cn(
                "inline-flex shrink-0 items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-xs tabular-nums",
                restriction && "border-warning-foreground/50 bg-warning"
              )}
              data-restriction={restriction ? "true" : undefined}
              data-testid="quest-objective-chip"
              key={`${objective.type}-${index}`}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex items-center gap-0.5">
                    <ObjectiveIcon icon={icon} />
                    {/* No icon for this objective: its words, so the chip is never a bare number. */}
                    {iconOnly && icon !== undefined ? null : (
                      <span aria-hidden>
                        {icon === undefined ? text : score}
                      </span>
                    )}
                    <span className="sr-only">
                      {restriction ? `${t("objectives.restriction")}: ` : null}
                      {text}
                    </span>
                  </span>
                </TooltipTrigger>
                <TooltipContent>{text}</TooltipContent>
              </Tooltip>
            </li>
          )
        }
        return (
          <li
            className={cn(
              "inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5",
              "text-sm",
              restriction && "border-warning-foreground/50 bg-warning"
            )}
            data-restriction={restriction ? "true" : undefined}
            data-testid="quest-objective-chip"
            key={`${objective.type}-${index}`}
          >
            {restriction ? (
              <span className="sr-only">{t("objectives.restriction")}: </span>
            ) : null}
            <ObjectiveIcon icon={icon} />
            <span className="min-w-0">{text}</span>
            {badgeText ? <span className="sr-only"> · </span> : null}
            {badgeText ? (
              <span
                className={cn(
                  "min-w-0 rounded-full px-1.5 text-xs font-medium",
                  badge?.kind === "met"
                    ? "bg-success text-success-foreground"
                    : "bg-muted text-muted-foreground"
                )}
                data-badge={badge?.kind}
                data-testid="quest-objective-badge"
              >
                {badgeText}
              </span>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
