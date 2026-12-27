import { Suspense, useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { Dices, Lock, X } from "lucide-react"
import type { UnitId } from "@workspace/game-domain"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

import { RaidState } from "@/features/daily-raids"
import {
  TEAM_EDITOR_NAMESPACES,
  TeamPickerFilterFields,
  usePickerUnits,
} from "@/features/team-editor"
import type { PickerUnit } from "@/features/team-editor"
import { TeamUnitPortrait } from "@/entities/team"
import type { TeamUnitView } from "@/entities/team"
import { useNumberFormat } from "@/shared/lib"
import {
  FiltersButton,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  UnitCombobox,
} from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import type { ByHandTeam } from "../../model/by-hand-roll"
import type { ByHandBattle } from "../../model/hre-by-hand"
import { useByHandTeams } from "../../model/use-by-hand-teams"

type TeamsProps = {
  battle: ByHandBattle
  unitView: (unitId: UnitId) => TeamUnitView
  onClose: () => void
}

/** Other teams for one battle that keep 4 skulls: a few random ones at a time, with characters to
 *  lock into every team and filters for the rest. */
export function ByHandTeamsDialog({
  battleName,
  onClose,
  battle,
  unitView,
}: TeamsProps & { battleName: string }) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat({ maximumFractionDigits: 0 })
  return (
    <ResponsiveDialog
      data-testid="hre-by-hand-teams"
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      open
      width="form"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>
          {t("payoff.byHand.teams.title", { battle: battleName })}
        </ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {t("payoff.byHand.teams.description", {
            max: numbers.format(Math.floor(battle.search.maxPower)),
          })}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      {/* The filters' names load with the first opening. */}
      <Suspense fallback={<LoadingBody state="loading" />}>
        <TeamsLoader battle={battle} onClose={onClose} unitView={unitView} />
      </Suspense>
    </ResponsiveDialog>
  )
}

function LoadingBody({ state }: { state: "loading" | "error" }) {
  return (
    <ResponsiveDialogBody>
      <RaidState state={state} />
    </ResponsiveDialogBody>
  )
}

function TeamsLoader(props: TeamsProps) {
  useTranslation([...TEAM_EDITOR_NAMESPACES])
  const catalog = usePickerUnits()
  return catalog.status === "ready" ? (
    <Teams {...props} catalog={catalog.data.units} />
  ) : (
    <LoadingBody state={catalog.status} />
  )
}

function Teams({
  battle,
  unitView,
  onClose,
  catalog,
}: TeamsProps & { catalog: readonly PickerUnit[] }) {
  const { t } = useTranslation(["hre", "common"])
  const numbers = useNumberFormat({ maximumFractionDigits: 0 })
  const unitName = useUnitName()
  const state = useByHandTeams(battle.search, catalog)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtersId = useId()
  const tooStrong = state.lockedPower > battle.search.maxPower
  return (
    <>
      <ResponsiveDialogBody className="gap-3">
        <div className="flex items-center gap-2">
          <FiltersButton
            aria-controls={filtersId}
            aria-expanded={filtersOpen}
            count={state.filterCount}
            onClick={() => setFiltersOpen(!filtersOpen)}
            testId="hre-by-hand-teams-filters"
          />
          {state.full ? null : (
            <div className="min-w-0 flex-1">
              <UnitCombobox
                emptyText={t("payoff.byHand.teams.noUnit")}
                groups={state.lockGroups}
                onChange={state.addLock}
                placeholder={t("payoff.byHand.teams.lock")}
              />
            </div>
          )}
        </div>
        {filtersOpen ? (
          <section
            aria-label={t("common:filtersControl.title")}
            className="flex flex-col gap-3 rounded-lg border p-3"
            id={filtersId}
          >
            <TeamPickerFilterFields
              className="grid-cols-2 @xl:grid-cols-3"
              filters={state.filters}
              onChange={state.changeFilters}
              options={state.filterOptions}
            />
            <Button
              className="self-start"
              disabled={state.filterCount === 0}
              onClick={state.clearFilters}
              size="sm"
              variant="ghost"
            >
              <X data-icon="inline-start" />
              {t("common:filtersControl.clear")}
            </Button>
          </section>
        ) : null}
        {state.locked.size > 0 ? (
          <div
            className="flex flex-wrap items-center gap-1.5"
            data-testid="hre-by-hand-teams-locked"
          >
            <span className="text-sm font-medium">
              {t("payoff.byHand.teams.locked")}
            </span>
            {[...state.locked].map((id) => {
              const name = unitName("Character", id)
              return (
                <Button
                  aria-label={t("payoff.byHand.teams.unlock", { name })}
                  key={id}
                  onClick={() => state.toggleLock(id)}
                  size="xs"
                  variant="secondary"
                >
                  {name}
                  <X data-icon="inline-end" />
                </Button>
              )
            })}
          </div>
        ) : null}
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {state.teams.length === 0
            ? tooStrong
              ? t("payoff.byHand.teams.tooStrong", {
                  power: numbers.format(state.lockedPower),
                })
              : t("payoff.byHand.teams.none")
            : t(
                state.fair
                  ? "payoff.byHand.teams.hint"
                  : "payoff.byHand.teams.weak"
              )}
        </p>
        <ul className="flex flex-col gap-2">
          {state.teams.map((team) => (
            <TeamOption
              full={state.full}
              key={team.key}
              locked={state.locked}
              onToggleLock={state.toggleLock}
              team={team}
              unitView={unitView}
            />
          ))}
        </ul>
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        <Button onClick={onClose} variant="outline">
          {t("common:common.close")}
        </Button>
        <Button data-testid="hre-by-hand-teams-reroll" onClick={state.reroll}>
          <Dices data-icon="inline-start" />
          {t("payoff.byHand.teams.reroll")}
        </Button>
      </ResponsiveDialogFooter>
    </>
  )
}

/** One rolled team: a tap on a character locks it into every team of the next roll. */
function TeamOption({
  team,
  locked,
  full,
  onToggleLock,
  unitView,
}: {
  team: ByHandTeam
  locked: ReadonlySet<UnitId>
  /** No other character can be locked. */
  full: boolean
  onToggleLock: (id: UnitId) => void
  unitView: (unitId: UnitId) => TeamUnitView
}) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat({ maximumFractionDigits: 0 })
  const percent = useNumberFormat({
    style: "percent",
    maximumFractionDigits: 0,
  })
  const unitName = useUnitName()
  return (
    <li
      className="flex flex-col gap-2 rounded-lg border p-2"
      data-testid="hre-by-hand-teams-team"
    >
      <div className="grid grid-cols-5 gap-1">
        {team.units.map(({ id, power }) => {
          const name = unitName("Character", id)
          const isLocked = locked.has(id)
          return (
            // Picking several keeps each its own look: a checkbox (ui-style-guide rule 3).
            <Pressable
              aria-checked={isLocked}
              aria-label={t("payoff.byHand.teams.lockUnit", { name })}
              className={cn(
                "relative flex min-w-0 flex-col items-center gap-1 rounded-lg border border-transparent p-1 text-center",
                isLocked && "border-primary bg-primary/25"
              )}
              disabled={full && !isLocked}
              key={id}
              onClick={() => onToggleLock(id)}
              role="checkbox"
            >
              {isLocked ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
                >
                  <Lock className="size-icon-xs" />
                </span>
              ) : null}
              <TeamUnitPortrait unit={unitView(id)} />
              <span className="w-full truncate text-xs font-medium">
                {name}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {numbers.format(power)}
              </span>
            </Pressable>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <Badge className="tabular-nums" variant="outline">
          {t("payoff.byHand.teams.power", {
            power: numbers.format(team.power),
          })}
        </Badge>
        <Badge className="tabular-nums" variant="outline">
          {t("payoff.byHand.chance", { chance: percent.format(team.chance) })}
        </Badge>
      </div>
    </li>
  )
}
