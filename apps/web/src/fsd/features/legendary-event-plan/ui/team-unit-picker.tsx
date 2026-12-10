import { Fragment, useId, useMemo, useState } from "react"
import type { Ref } from "react"
import { useTranslation } from "react-i18next"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { Input } from "@workspace/ui/components/input"
import { Switch } from "@workspace/ui/components/switch"

import {
  eventUnitChipData,
  unitEffectivePower,
  useObjectiveLabel,
} from "@/entities/legendary-event"
import type {
  LaneProgressView,
  LegendaryEventLane,
  LegendaryEventRosterUnit,
  LegendaryEventUnit,
} from "@/entities/legendary-event"
import {
  useUnitFactionName,
  useUnitName,
  useUnitSearchNames,
} from "@/shared/unit-name"

import { MAX_TEAM_MEMBERS } from "../model/team-editor-draft"
import {
  buildPickerTiles,
  filterPickerTiles,
  notMatchingStart,
  objectiveChipCounts,
  toggleObjectiveChip,
} from "../model/team-picker"
import type {
  PickerEstimates,
  PickerGoalsPreview,
  PickerSort,
} from "../model/team-picker"
import { TeamPickerObjectiveChips } from "./team-picker-objective-chips"
import { TeamPickerSearchRow } from "./team-picker-search-row"
import { SelectedChip } from "./team-picker-selected-chip"
import { TeamPickerSort } from "./team-picker-sort"
import { TeamPickerRow } from "./team-picker-row"
import { ListDivider, SegmentedControl } from "@/shared/ui"

/**
 * The editor's unit picker (design D7, create team B from the Dec 10 feedback): a name search with
 * its options (Units all / unlocked, a Points left / Power sort, Power by default, and Goals
 * Preview), then the lane's objectives as multi-select chips, then the lane's allowed units as
 * checkbox rows (`TeamPickerRow`: the unit as the board shows it, following the LE unit tile view,
 * its goal badge and horde-mode tier). A tap toggles membership up to five; the editor refuses a
 * sixth and pulses its count. While the editor picks a reserve (`pickingReserve`), a tap sets or
 * clears the reserve instead. Members and the reserve stay listed whatever the filters say; one
 * the lane no longer allows (no row) is listed above the list with a remove button. With Goals
 * Preview on, rows show units at their goal targets with a preview marker.
 *
 * Each chip says how many listed units satisfy it together with the selected ones. Units meeting
 * every selected objective come first under a "Meets …" divider, the others follow dimmed under
 * "Other units" (still selectable, with an accessible "does not satisfy" description). The chip
 * selection lives as long as the picker: it resets when the editor closes and survives Save and add
 * another.
 */
export function TeamUnitPicker({
  lane,
  units,
  roster,
  memberUnitIds,
  reserveUnitId,
  onlyUnlockedDefault,
  onToggleMember,
  onToggleReserve,
  goalsPreview,
  goalLines,
  searchInputRef,
  progress,
  estimates,
  initialObjectives = [],
  pickingReserve = false,
}: {
  lane: LegendaryEventLane
  units: readonly LegendaryEventUnit[]
  roster: readonly LegendaryEventRosterUnit[] | undefined
  memberUnitIds: readonly string[]
  reserveUnitId: string | null
  onlyUnlockedDefault: boolean
  onToggleMember: (unitId: string) => void
  onToggleReserve: (unitId: string) => void
  goalsPreview?: PickerGoalsPreview
  goalLines?: (unitId: string) => readonly string[]
  /** The search field, focused by Save and add another. */
  searchInputRef?: Ref<HTMLInputElement>
  /** The lane's synced progress; undefined while it loads or failed (nothing is cleared). */
  progress?: LaneProgressView
  /** The lane's clear estimates on the synced roster; absent when unavailable. */
  estimates?: PickerEstimates
  /** The objective chips selected when the picker opens (a suggestion's objectives). */
  initialObjectives?: readonly number[]
  /** The editor is picking a reserve: a row tap sets (or clears) the reserve. */
  pickingReserve?: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  const isMobile = useIsMobile()
  const unitName = useUnitName()
  const searchNamesOf = useUnitSearchNames()
  const factionNameOf = useUnitFactionName()
  const objectiveLabel = useObjectiveLabel()
  const [search, setSearch] = useState("")
  const [onlyUnlocked, setOnlyUnlocked] = useState(onlyUnlockedDefault)
  const [selectedObjectives, setSelectedObjectives] = useState<number[]>(() => [
    ...initialObjectives,
  ])
  const [sort, setSort] = useState<PickerSort>("power")
  const describedByPrefix = useId()
  const [preview, setPreview] = useState(
    Boolean(goalsPreview?.available && goalsPreview.enabled)
  )
  const previewOn = Boolean(goalsPreview?.available && preview)
  const shownRoster = previewOn ? goalsPreview?.roster : roster
  const rosterById = useMemo(
    () =>
      new Map((shownRoster ?? []).map((unit) => [unit.unitId as string, unit])),
    [shownRoster]
  )
  const nameOf = (unit: { id: string }) => unitName("Character", unit.id)
  const powerConfig =
    estimates !== "pending" && estimates?.config?.unitPower
      ? estimates.config
      : undefined
  // Power reads the shown roster (synced or Goals Preview); without power data the sort falls back
  // to Points left (spec: the picker has a Points left / Power sort).
  const shownSort: PickerSort = powerConfig ? sort : "pointsLeft"
  const hordeTiers =
    estimates === "pending" ? undefined : estimates?.config?.hordeTiers
  const tiles = useMemo(
    () =>
      buildPickerTiles(
        lane,
        units,
        shownRoster,
        (unit) => unitName("Character", unit.id),
        selectedObjectives,
        {
          progress,
          sort: shownSort,
          powerOf: powerConfig
            ? (unitId) => unitEffectivePower(unitId, rosterById, powerConfig)
            : undefined,
        }
      ),
    [
      lane,
      units,
      shownRoster,
      unitName,
      rosterById,
      selectedObjectives,
      progress,
      shownSort,
      powerConfig,
    ]
  )
  const selected = new Set([
    ...memberUnitIds,
    ...(reserveUnitId ? [reserveUnitId] : []),
  ])
  const shown = filterPickerTiles(tiles, {
    search,
    onlyUnlocked,
    selected,
    nameOf,
    searchNamesOf,
    factionNameOf,
  })
  const dividerAt = notMatchingStart(shown, selectedObjectives)
  // A saved member or reserve the lane no longer allows has no tile: list it with a remove button
  // so the team can still be fixed and saved.
  const tiled = new Set(tiles.map((tile) => tile.unit.id as string))
  const untiledMembers = memberUnitIds.filter((unitId) => !tiled.has(unitId))
  const untiledReserve =
    reserveUnitId && !tiled.has(reserveUnitId) ? reserveUnitId : null
  const objectives = lane.unitsRestrictions.toSorted(
    (a, b) => a.index - b.index
  )
  const chipCounts = objectiveChipCounts(
    shown,
    objectives.map((objective) => objective.index),
    selectedObjectives
  )
  const selectedLabels = objectives
    .filter((objective) => selectedObjectives.includes(objective.index))
    .map((objective) => ({
      index: objective.index,
      label: objectiveLabel(objective).label,
    }))

  const pickerOptions = (
    <>
      {/* The leaderboard's and Master table's Units choice, in the same words (LE audit 2, X4). */}
      <SegmentedControl
        label={t("masterTable.unitSet.label")}
        onValueChange={(set) => setOnlyUnlocked(set === "unlocked")}
        options={[
          {
            value: "all",
            label: t("masterTable.unitSet.all"),
          },
          {
            value: "unlocked",
            label: t("masterTable.unitSet.unlocked"),
          },
        ]}
        testId="team-picker-unit-set"
        value={onlyUnlocked ? "unlocked" : "all"}
      />
      <TeamPickerSort
        onChange={setSort}
        powerAvailable={Boolean(powerConfig)}
        value={shownSort}
      />
      {goalsPreview ? (
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={previewOn}
            data-testid="team-picker-goals-preview"
            disabled={!goalsPreview.available}
            onCheckedChange={(enabled) => {
              setPreview(enabled)
              goalsPreview.onToggle?.(enabled)
            }}
          />
          {t("goalsPreview.switch")}
        </label>
      ) : null}
    </>
  )
  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="team-unit-picker">
      {untiledMembers.length > 0 || untiledReserve ? (
        <ul
          className="flex min-w-0 flex-wrap gap-1.5"
          data-testid="team-picker-selected"
        >
          {untiledMembers.map((unitId) => (
            <SelectedChip
              key={unitId}
              label={nameOf({ id: unitId })}
              onRemove={() => onToggleMember(unitId)}
              removeLabel={t("teams.picker.remove", {
                name: nameOf({ id: unitId }),
              })}
              unitId={unitId}
            />
          ))}
          {untiledReserve ? (
            <SelectedChip
              key={`reserve-${untiledReserve}`}
              label={`${nameOf({ id: untiledReserve })} · ${t("teams.reserve")}`}
              onRemove={() => onToggleReserve(untiledReserve)}
              removeLabel={t("teams.picker.unsetReserve", {
                name: nameOf({ id: untiledReserve }),
              })}
              reserve
              unitId={untiledReserve}
            />
          ) : null}
        </ul>
      ) : null}
      {pickingReserve ? (
        <p
          className="text-sm text-primary"
          data-testid="team-picker-reserve-hint"
          role="status"
        >
          {t("teams.picker.pickReserve")}
        </p>
      ) : memberUnitIds.length === MAX_TEAM_MEMBERS ? (
        <p className="text-sm text-muted-foreground">
          {t("teams.picker.full")}
        </p>
      ) : null}
      <TeamPickerSearchRow
        activeCount={[onlyUnlocked, previewOn].filter(Boolean).length}
        isMobile={isMobile}
        options={pickerOptions}
        search={(className) => (
          <Input
            aria-label={t("teams.picker.search")}
            className={className}
            data-testid="team-picker-search"
            ref={searchInputRef}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("teams.picker.searchPlaceholder")}
            type="search"
            value={search}
          />
        )}
      />
      <TeamPickerObjectiveChips
        counts={chipCounts}
        objectives={objectives}
        onToggle={(index) =>
          setSelectedObjectives((current) =>
            toggleObjectiveChip(current, index)
          )
        }
        selected={selectedObjectives}
      />
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("teams.picker.empty")}
        </p>
      ) : (
        // One column of rows on a phone, two on desktop (create team B, feedback Dec 10).
        <ul
          className="grid gap-1.5 md:grid-cols-2"
          data-testid="team-picker-grid"
        >
          {shown.map((tile, at) => {
            const id = tile.unit.id
            const name = nameOf(tile.unit)
            const missing = selectedLabels
              .filter((entry) => !tile.satisfied.includes(entry.index))
              .map((entry) => entry.label)
            return (
              <Fragment key={id}>
                {at === 0 && selectedLabels.length > 0 && tile.matches ? (
                  <li
                    className="col-span-full"
                    data-testid="team-picker-matching-divider"
                  >
                    <ListDivider
                      label={t("teams.picker.matchingDivider", {
                        objectives: selectedLabels
                          .map((entry) => entry.label)
                          .join(" · "),
                      })}
                    />
                  </li>
                ) : null}
                {at === dividerAt ? (
                  <li
                    className="col-span-full"
                    data-testid="team-picker-not-matching-divider"
                  >
                    <ListDivider label={t("teams.picker.notMatchingDivider")} />
                  </li>
                ) : null}
                <TeamPickerRow
                  // Rarity, rank, levels and Healer / Mechanic as the board shows them, for every
                  // unit the shown roster holds (synced, or Goals Preview's targets).
                  chip={eventUnitChipData(
                    id,
                    shownRoster ? rosterById : undefined,
                    tile.unit.traits
                  )}
                  dimmed={!tile.matches}
                  goalLines={goalLines?.(id) ?? []}
                  isMember={memberUnitIds.includes(id)}
                  isReserve={reserveUnitId === id}
                  locked={tile.owned === false}
                  missing={missing}
                  missingId={`${describedByPrefix}-${id}`}
                  name={name}
                  onToggle={() =>
                    pickingReserve ? onToggleReserve(id) : onToggleMember(id)
                  }
                  pickingReserve={pickingReserve}
                  previewed={Boolean(
                    previewOn && goalsPreview?.previewed.has(id)
                  )}
                  tier={hordeTiers?.get(id) ?? null}
                  unitId={id}
                />
              </Fragment>
            )
          })}
        </ul>
      )}
    </div>
  )
}
