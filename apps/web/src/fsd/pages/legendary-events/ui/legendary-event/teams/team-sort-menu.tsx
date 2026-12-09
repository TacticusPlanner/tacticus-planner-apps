import { useId } from "react"
import { useTranslation } from "react-i18next"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import { ToolbarField } from "@/shared/ui"

import { TEAM_SORTS } from "../../../model/legendary-event/teams/team-sort"
import type { TeamSort } from "../../../model/legendary-event/teams/team-sort"

/**
 * The team cards' sort (feedback Dec 9): five exclusive orders, so a labelled Select
 * (ui-style-guide rule 3).
 */
export function TeamSortMenu({
  value,
  onChange,
}: {
  value: TeamSort
  onChange: (sort: TeamSort) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const labelId = useId()
  return (
    <ToolbarField label={t("teams.sort.title")} labelId={labelId}>
      <Select
        onValueChange={(next) => {
          const sort = TEAM_SORTS.find((entry) => entry === next)
          if (sort) onChange(sort)
        }}
        value={value}
      >
        <SelectTrigger
          aria-labelledby={labelId}
          className="min-w-36"
          data-testid="team-sort"
          size="sm"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {TEAM_SORTS.map((sort) => (
            <SelectItem
              data-testid={`team-sort-${sort}`}
              key={sort}
              value={sort}
            >
              {t(`teams.sort.options.${sort}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </ToolbarField>
  )
}
