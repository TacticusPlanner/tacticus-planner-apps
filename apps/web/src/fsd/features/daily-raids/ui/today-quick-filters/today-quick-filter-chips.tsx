import { useId, useState } from "react"
import type { ReactNode } from "react"
import { HelpCircle } from "lucide-react"
import { useTranslation } from "react-i18next"
import { ToggleGroup } from "@workspace/ui/components/toggle-group"

import {
  FILTER_CHIP_CLASS_NAME,
  HintedToggleGroupItem,
  HintLines,
  HintTrigger,
} from "@/shared/ui"

import type { PlanRaidSettings } from "@/entities/planning-setting"

import {
  TODAY_QUICK_FILTERS,
  isTodayQuickFilter,
  quickFilterCopy,
} from "../../model/today-quick-filters/today-quick-filters"
import type { TodayQuickFilter } from "../../model/today-quick-filters/today-quick-filters"
import { hasNode } from "@/shared/lib"

/**
 * Today's quick filters as a multi-select chip row (Collection's chip style). Each chip's tooltip
 * explains it, and every chip that is on adds one line under the row saying what it changes. A chip
 * offers the opposite of the account's planning setting (`account`), for this visit only. The row
 * keeps its own selection until `value` changes: the update behind `onChange` can commit about a
 * second later on a large account, and a second toggle in that window must start from the first.
 *
 * `extra` adds a page's own chips on the same line.
 */
export function TodayQuickFilterChips({
  value,
  onChange,
  account,
  hidden = [],
  extra,
}: {
  value: readonly TodayQuickFilter[]
  onChange: (next: TodayQuickFilter[]) => void
  /** The account's settings, which decide what each chip offers. */
  account: PlanRaidSettings
  /** Chips not offered right now (e.g. "CE nodes only" while no campaign event runs). */
  hidden?: readonly TodayQuickFilter[]
  /** A page's own chips, on the chips' line after Today's (HSE's "Ignore goals"). */
  extra?: ReactNode
}) {
  const { t } = useTranslation("dailies")
  const labelId = useId()
  const [selected, setSelected] = useState(value)
  const [committed, setCommitted] = useState(value)
  if (committed !== value) {
    setCommitted(value)
    setSelected(value)
  }

  const shown = TODAY_QUICK_FILTERS.filter((quick) => !hidden.includes(quick))
  const copyOf = (quick: TodayQuickFilter) => quickFilterCopy(quick, account)
  // Hover or focus explains one chip; touch has no hover, so one (?) explains them all.
  const caption = (
    <span className="flex items-center gap-1 text-xs text-muted-foreground">
      <span id={labelId}>{t("quickFilters.label")}</span>
      <HintTrigger
        data-testid="today-quick-filters-help"
        hint={
          <HintLines
            lines={[
              t("quickFilters.visitOnly"),
              ...shown.map(
                (quick) =>
                  `${t(`quickFilters.chip.${copyOf(quick)}`)}: ${t(`quickFilters.help.${copyOf(quick)}`)}`
              ),
            ]}
          />
        }
        label={t("quickFilters.helpLabel")}
      >
        <HelpCircle aria-hidden className="size-icon-sm" />
      </HintTrigger>
    </span>
  )
  const group = (
    <ToggleGroup
      type="multiple"
      variant="outline"
      size="sm"
      spacing={1}
      className="flex-wrap"
      aria-labelledby={labelId}
      value={[...selected]}
      onValueChange={(values) => {
        const next = values.filter(isTodayQuickFilter)
        setSelected(next)
        onChange(next)
      }}
    >
      {shown.map((quick) => (
        <HintedToggleGroupItem
          key={quick}
          value={quick}
          className={FILTER_CHIP_CLASS_NAME}
          hint={t(`quickFilters.help.${copyOf(quick)}`)}
          data-testid={`today-quick-filter-${quick}`}
        >
          {t(`quickFilters.chip.${copyOf(quick)}`)}
        </HintedToggleGroupItem>
      ))}
    </ToggleGroup>
  )
  const chips = hasNode(extra) ? (
    <div className="flex flex-wrap items-center gap-1">
      {group}
      {extra}
    </div>
  ) : (
    group
  )
  const on = shown.filter((quick) => selected.includes(quick))
  const notes = on.map((quick) => (
    <p
      key={quick}
      className="text-xs text-muted-foreground"
      data-testid={`today-quick-filter-note-${quick}`}
    >
      {t(`quickFilters.note.${copyOf(quick)}`)}
    </p>
  ))

  return (
    <div className="flex flex-col gap-1.5" data-testid="today-quick-filters">
      {caption}
      {chips}
      {notes}
      {on.some((quick) => quick !== "ceNodesOnly") ? (
        <p
          className="text-xs text-muted-foreground"
          data-testid="today-quick-filters-visit-only"
        >
          {t("quickFilters.visitOnly")}
        </p>
      ) : null}
    </div>
  )
}
