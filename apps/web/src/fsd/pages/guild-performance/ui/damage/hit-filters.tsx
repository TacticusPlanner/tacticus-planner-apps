import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { ListFilter, X } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { characterIcon, mowIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"

import { fmtTime } from "@/entities/guild-raid/performance"
import { EncounterIcon } from "@/entities/raid-boss"
import {
  EntityIcon,
  InfoPopover,
  SearchField,
  TruncatedText,
} from "@/shared/ui"

import {
  EMPTY_HIT_FILTERS,
  fromLocalInput,
  hasHitFilters,
  toLocalInput,
} from "../../model/hit-filters"
import type { HitFilters } from "../../model/hit-filters"
import { usePerformanceContext } from "../../model/performance-context"
import { LIST_KEY } from "../../model/use-hit-filter-options"
import type {
  HitFilterColumn,
  HitFilterOptions,
  Option,
  OptionIcon,
} from "../../model/use-hit-filter-options"

/** A search box shows once a list is longer than this. */
const SEARCH_FROM = 8
const DAY_MS = 86_400_000

const activeIn = (column: HitFilterColumn, filters: HitFilters) =>
  column === "time"
    ? filters.from !== null || filters.until !== null
    : filters[LIST_KEY[column]].length > 0

/**
 * A column's filter: a small button (tinted while the column filters) opening the column's picker.
 * `withLabel` names the column on the button, for the card list, which has no headers.
 */
export function HitFilterButton({
  column,
  filters,
  onChange,
  options,
  withLabel = false,
}: {
  column: HitFilterColumn
  filters: HitFilters
  onChange: (filters: HitFilters) => void
  options: HitFilterOptions
  withLabel?: boolean
}) {
  const { t } = useTranslation("guildPerformance")
  const active = activeIn(column, filters)
  const name = t(`hitFilters.column.${column}`)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          aria-label={t("hitFilters.filterBy", { column: name })}
          className={cn(
            !withLabel && "text-muted-foreground",
            active && "text-primary"
          )}
          size={withLabel ? "sm" : "icon-sm"}
          variant={withLabel ? (active ? "secondary" : "outline") : "ghost"}
        >
          <ListFilter aria-hidden className="size-icon-sm" />
          {withLabel ? name : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3">
        {column === "time" ? (
          <TimePicker filters={filters} onChange={onChange} />
        ) : (
          <OptionPicker
            onChange={(values) =>
              onChange({ ...filters, [LIST_KEY[column]]: values })
            }
            options={options[column]}
            title={name}
            values={filters[LIST_KEY[column]]}
          />
        )}
      </PopoverContent>
    </Popover>
  )
}

function OptionPicker({
  title,
  options,
  values,
  onChange,
}: {
  title: string
  options: readonly Option[]
  values: readonly string[]
  onChange: (values: string[]) => void
}) {
  const { t } = useTranslation("guildPerformance")
  const [query, setQuery] = useState("")
  const needle = query.trim().toLocaleLowerCase()
  const shown = needle
    ? options.filter((option) =>
        option.label.toLocaleLowerCase().includes(needle)
      )
    : options

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <PopoverTitle>{title}</PopoverTitle>
        {values.length > 0 ? (
          <Button onClick={() => onChange([])} size="xs" variant="ghost">
            {t("filters.clear")}
          </Button>
        ) : null}
      </div>
      {options.length > SEARCH_FROM ? (
        <SearchField
          label={t("hitFilters.search", { column: title })}
          onChange={setQuery}
          placeholder={t("hitFilters.searchPlaceholder")}
          value={query}
        />
      ) : null}
      <ul className="flex max-h-72 flex-col overflow-y-auto">
        {shown.map((option) => (
          <OptionRow
            checked={values.includes(option.value)}
            key={option.value}
            onChange={(checked) =>
              onChange(
                checked
                  ? [...values, option.value]
                  : values.filter((value) => value !== option.value)
              )
            }
            option={option}
          />
        ))}
      </ul>
    </div>
  )
}

function OptionRow({
  option,
  checked,
  onChange,
}: {
  option: Option
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  const id = useId()
  return (
    <li>
      <label
        className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md interactive-surface px-1.5 py-1 pointer-coarse:min-h-12"
        htmlFor={id}
      >
        <Checkbox
          checked={checked}
          id={id}
          onCheckedChange={(next) => onChange(next === true)}
        />
        {option.icon ? (
          <OptionIconView icon={option.icon} label={option.label} />
        ) : null}
        <span className="flex min-w-0 flex-col">
          <TruncatedText className="text-sm">{option.label}</TruncatedText>
          {option.detail ? (
            <TruncatedText className="text-xs text-muted-foreground">
              {option.detail}
            </TruncatedText>
          ) : null}
        </span>
      </label>
    </li>
  )
}

function OptionIconView({ icon, label }: { icon: OptionIcon; label: string }) {
  if (icon.kind === "encounter")
    return (
      <EncounterIcon
        size="portrait-sm"
        slot={icon.slot}
        unitSetId={icon.unitSetId}
      />
    )
  const unitId = icon.unitId as UnitId
  return (
    <EntityIcon
      alt=""
      className="rounded-full bg-muted"
      fallback={label}
      size="portrait-sm"
      src={icon.machine ? mowIcon(unitId) : characterIcon(unitId)}
    />
  )
}

function TimePicker({
  filters,
  onChange,
}: {
  filters: HitFilters
  onChange: (filters: HitFilters) => void
}) {
  const { t } = useTranslation("guildPerformance")
  const fromId = useId()
  const untilId = useId()
  const since = (days: number) =>
    onChange({
      ...filters,
      from: new Date(Date.now() - days * DAY_MS).toISOString(),
      until: null,
    })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <PopoverTitle>{t("hitFilters.column.time")}</PopoverTitle>
        {filters.from || filters.until ? (
          <Button
            onClick={() => onChange({ ...filters, from: null, until: null })}
            size="xs"
            variant="ghost"
          >
            {t("filters.clear")}
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => since(1)} size="sm" variant="outline">
          {t("hitFilters.last24h")}
        </Button>
        <Button onClick={() => since(7)} size="sm" variant="outline">
          {t("hitFilters.last7d")}
        </Button>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={fromId}>{t("hitFilters.from")}</Label>
        <Input
          id={fromId}
          onChange={(event) =>
            onChange({ ...filters, from: fromLocalInput(event.target.value) })
          }
          type="datetime-local"
          value={toLocalInput(filters.from)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={untilId}>{t("hitFilters.until")}</Label>
        <Input
          id={untilId}
          onChange={(event) =>
            onChange({ ...filters, until: fromLocalInput(event.target.value) })
          }
          type="datetime-local"
          value={toLocalInput(filters.until)}
        />
      </div>
    </div>
  )
}

/** The names a list filter picked, as their labels. */
function namesOf(values: readonly string[], options: readonly Option[]) {
  return values.map(
    (value) => options.find((option) => option.value === value)?.label ?? value
  )
}

/**
 * Above the hit list while it is filtered: how many hits show, a removable chip per filtered column, Clear
 * all, and that the figures above still cover every hit. The card list, which has no headers, also gets
 * a filter button per column here.
 */
export function HitFilterBar({
  filters,
  onChange,
  options,
  columns,
  shown,
  total,
  withButtons,
}: {
  filters: HitFilters
  onChange: (filters: HitFilters) => void
  options: HitFilterOptions
  /** The columns that can filter this list. */
  columns: readonly HitFilterColumn[]
  shown: number
  total: number
  withButtons: boolean
}) {
  const { t } = useTranslation("guildPerformance")
  const { flags, locale } = usePerformanceContext()
  const filtered = hasHitFilters(filters)
  // Where the figures above follow the filters (see the Damage detail).
  const note = flags.seesOthers
    ? "followsAll"
    : flags.level === "ownOnly"
      ? "followsOwn"
      : "listOnly"
  if (!filtered && !withButtons) return null

  const chips: { key: string; label: string; clear: () => void }[] = []
  for (const column of columns) {
    if (!activeIn(column, filters)) continue
    if (column === "time") {
      chips.push({
        key: column,
        label:
          filters.from && filters.until
            ? t("hitFilters.chip.between", {
                from: fmtTime(filters.from, locale),
                until: fmtTime(filters.until, locale),
              })
            : filters.from
              ? t("hitFilters.chip.since", {
                  from: fmtTime(filters.from, locale),
                })
              : t("hitFilters.chip.until", {
                  until: fmtTime(filters.until ?? "", locale),
                }),
        clear: () => onChange({ ...filters, from: null, until: null }),
      })
      continue
    }
    const key = LIST_KEY[column]
    const picked = namesOf(filters[key], options[column])
    // One or two names, else the first and how many more ("Lion +2").
    const [first = "", second = ""] = picked
    const names =
      picked.length === 1
        ? first
        : picked.length === 2
          ? t("hitFilters.chip.two", { first, second })
          : t("hitFilters.chip.more", { first, extra: picked.length - 1 })
    chips.push({
      key: column,
      label: column === "team" ? t("hitFilters.chip.team", { names }) : names,
      clear: () => onChange({ ...filters, [key]: [] }),
    })
  }

  return (
    <div className="flex flex-col gap-2" data-testid="gp-hit-filters">
      {withButtons ? (
        <div className="flex flex-wrap gap-2">
          {columns.map((column) => (
            <HitFilterButton
              column={column}
              filters={filters}
              key={column}
              onChange={onChange}
              options={options}
              withLabel
            />
          ))}
        </div>
      ) : null}
      {filtered ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground tabular-nums">
            {t("hitFilters.showing", { shown, total })}
          </span>
          <InfoPopover label={t("hitFilters.whatFollows")}>
            {t(`hitFilters.${note}`)}
          </InfoPopover>
          {chips.map((chip) => (
            <Pressable
              aria-label={t("summary.remove", { filter: chip.label })}
              className="inline-flex items-center gap-1 rounded-full border border-primary bg-primary/10 px-2.5 py-0.5 text-sm pointer-coarse:py-2"
              key={chip.key}
              onClick={chip.clear}
              type="button"
            >
              {chip.label}
              <X aria-hidden className="size-icon-sm" />
            </Pressable>
          ))}
          <Button
            onClick={() => onChange(EMPTY_HIT_FILTERS)}
            size="sm"
            variant="ghost"
          >
            {t("filters.clear")}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
