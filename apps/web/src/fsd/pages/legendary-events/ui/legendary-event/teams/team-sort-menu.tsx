import { useTranslation } from "react-i18next"
import { ArrowDownUp } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

import { TEAM_SORTS } from "../../../model/legendary-event/teams/team-sort"
import type { TeamSort } from "../../../model/legendary-event/teams/team-sort"

/** The team cards' sort (feedback Dec 9): a compact menu button naming the current order. */
export function TeamSortMenu({
  value,
  onChange,
}: {
  value: TeamSort
  onChange: (sort: TeamSort) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={t("teams.sort.label", {
            sort: t(`teams.sort.options.${value}`),
          })}
          data-testid="team-sort"
          size="sm"
          variant="ghost"
        >
          <ArrowDownUp aria-hidden="true" />
          {t(`teams.sort.options.${value}`)}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t("teams.sort.title")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          onValueChange={(next) => {
            const sort = TEAM_SORTS.find((entry) => entry === next)
            if (sort) onChange(sort)
          }}
          value={value}
        >
          {TEAM_SORTS.map((sort) => (
            <DropdownMenuRadioItem
              data-testid={`team-sort-${sort}`}
              key={sort}
              value={sort}
            >
              {t(`teams.sort.options.${sort}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
