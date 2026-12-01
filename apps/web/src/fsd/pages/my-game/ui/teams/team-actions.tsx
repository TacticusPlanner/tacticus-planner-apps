import { useTranslation } from "react-i18next"
import { MoreHorizontal, Pencil, Target, Trash2 } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { cn } from "@workspace/ui/lib/utils"

import type { Team } from "@/entities/team"

import { teamHasGoalUnits } from "../../model/teams/team-goal-units"

/** What a card or row can do with its team; moving is by its drag grip. */
export interface TeamActions {
  /** Opens the editor on the team as it is now; the editor keeps it if the team is deleted meanwhile. */
  onEdit: (team: Team) => void
  onDelete: (team: Team) => void
  /** Opens Create goals on the team's units; absent while the roster has not synced. */
  onCreateGoals?: (team: Team) => void
}

/**
 * A team's "…" menu on its card or row (32px with a mouse, 48px on touch): Create goals, Edit,
 * then a destructive Delete. Create goals is disabled, with its reason, for a team with no units
 * and left out until the roster has synced. Edit is the only way into the editor; Delete asks first.
 */
export function TeamActionButtons({
  team,
  actions,
  className,
}: {
  team: Team
  actions: TeamActions
  className?: string
}) {
  const { t } = useTranslation("teams")
  const { onCreateGoals } = actions
  const hasUnits = teamHasGoalUnits(team)
  return (
    <span
      className={cn("relative z-10 flex shrink-0 items-center", className)}
      data-testid="team-actions"
    >
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={t("card.menu.label", { name: team.name })}
            className="text-muted-foreground hover:text-foreground pointer-coarse:size-12"
            data-testid="team-actions-trigger"
            size="icon-sm"
            variant="ghost"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {onCreateGoals ? (
            <DropdownMenuItem
              disabled={!hasUnits}
              onSelect={() => onCreateGoals(team)}
            >
              <Target />
              {/* A disabled item names its reason on a second line: menus have no hover hint. */}
              <span className="grid">
                {t("card.menu.createGoals")}
                {hasUnits ? null : (
                  <span className="text-xs text-muted-foreground">
                    {t("card.menu.createGoalsNoUnits")}
                  </span>
                )}
              </span>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={() => actions.onEdit(team)}>
            <Pencil />
            {t("card.menu.edit")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => actions.onDelete(team)}
            variant="destructive"
          >
            <Trash2 />
            {t("card.menu.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  )
}
