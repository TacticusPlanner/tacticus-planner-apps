import { useMemo, useState } from "react"
import { groupByFaction } from "@workspace/game-domain"
import type { FactionId, UnitId } from "@workspace/game-domain"

import {
  activeFilterCount,
  defaultPickerFilters,
  filterPickerUnits,
  pickerFilterOptions,
} from "@/features/team-editor"
import type { PickerFilters, PickerUnit } from "@/features/team-editor"
import { useFactionName } from "@/shared/unit-name"

import { rollTeams } from "./by-hand-roll"
import type { ByHandRoll, ByHandSearch } from "./by-hand-roll"

/** The teams on screen for one battle, with the characters locked into every team and the filters
 *  for the other slots. A change that the shown teams may break rolls new ones; locking or
 *  unlocking a shown character waits for the next reroll. */
export function useByHandTeams(
  search: ByHandSearch,
  catalog: readonly PickerUnit[]
) {
  const factionName = useFactionName()
  const units = useMemo(() => {
    const ids = new Set<string>(search.candidates.map(({ id }) => id))
    return catalog.filter(({ id }) => ids.has(id))
  }, [catalog, search])
  const roll = (
    locked: ReadonlySet<UnitId>,
    filters: PickerFilters,
    shown?: ByHandRoll
  ) => {
    const allowed = new Set<string>(
      filterPickerUnits(units, filters, { mows: false }).map(({ id }) => id)
    )
    return rollTeams(search, {
      locked,
      allowed: (id) => allowed.has(id),
      shown: new Set(shown?.teams.map(({ key }) => key)),
    })
  }
  const [locked, setLocked] = useState<ReadonlySet<UnitId>>(new Set())
  const [filters, setFilters] = useState(defaultPickerFilters)
  const [result, setResult] = useState(() => roll(locked, filters))
  const lockedPower = search.candidates
    .filter(({ id }) => locked.has(id))
    .reduce((total, { power }) => total + power, 0)

  const changeFilters = (next: PickerFilters) => {
    setFilters(next)
    setResult(roll(locked, next))
  }
  return {
    ...result,
    locked,
    lockedPower,
    /** Every slot is locked, so no other character can be. */
    full: locked.size >= search.slots,
    toggleLock: (id: UnitId) => {
      const next = new Set(locked)
      if (!next.delete(id)) next.add(id)
      setLocked(next)
      // Without a team on screen, unlocking is the way back to one.
      if (result.teams.length === 0) setResult(roll(next, filters))
    },
    /** Locks a character the shown teams may lack, so they are rolled again with it. */
    addLock: (id: UnitId) => {
      const next = new Set([...locked, id])
      setLocked(next)
      setResult(roll(next, filters))
    },
    /** The characters that can still be locked, by faction. */
    lockGroups: groupByFaction(
      units
        .filter(({ id }) => !locked.has(id as UnitId))
        .map((unit) => ({
          id: unit.id as UnitId,
          name: unit.name,
          faction: unit.faction as FactionId,
        })),
      factionName
    ),
    filters,
    filterCount: activeFilterCount(filters),
    filterOptions: pickerFilterOptions(units),
    changeFilters: (patch: Partial<PickerFilters>) =>
      changeFilters({ ...filters, ...patch }),
    clearFilters: () => changeFilters(defaultPickerFilters),
    reroll: () => setResult(roll(locked, filters, result)),
  }
}
