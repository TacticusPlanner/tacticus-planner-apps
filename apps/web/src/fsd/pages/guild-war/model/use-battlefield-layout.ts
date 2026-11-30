import { useCallback, useState } from "react"

import { storedPreference, usePersistedSelection } from "@/shared/lib"

import {
  attackedCells,
  canSwap,
  layoutText,
  parseLayout,
  swapCells,
  warLayout,
} from "../lib/battlefield"
import type { BattlefieldLayout, GridCell } from "../lib/battlefield"
import type { GuildWarSeason } from "../lib/season"
import type { GuildWar } from "./types"

/** The current war's battlefield as last arranged on this device: "<warId>|<layout>" ("" for the
 *  war id before the war exists, which the first attack then starts). */
const LAYOUT_STORAGE_KEY = storedPreference("guildWar", "layout")
const isStoredString = (value: unknown): value is string =>
  typeof value === "string"
const SEPARATOR = "|"

const NO_LAYOUT: BattlefieldLayout = []

/**
 * The war's battlefield: which zone sits in each cell (`warLayout`: arranged here, kept per war and
 * device, with the cells attacks were logged in holding their zones), the cells attacked, and
 * `swap` to trade two cells' zones (`canSwap`). An ended war's (`remember` false) is arranged for
 * the moment only, so it never replaces the current war's.
 */
export function useBattlefieldLayout(
  season: GuildWarSeason | undefined,
  war: GuildWar | null,
  remember = true
) {
  const [persisted, setPersisted] = usePersistedSelection(
    LAYOUT_STORAGE_KEY,
    isStoredString,
    ""
  )
  const [local, setLocal] = useState("")
  const stored = remember ? persisted : local
  const setStored = remember ? setPersisted : setLocal
  const at = stored.indexOf(SEPARATOR)
  const storedWar = at >= 0 ? stored.slice(0, at) : null
  const warId = war?.id ?? ""
  const own =
    storedWar !== null && (storedWar === warId || storedWar === "")
      ? parseLayout(stored.slice(at + 1))
      : null
  const attacks = war?.attacks ?? []
  const layout = season ? warLayout(season, own, attacks) : NO_LAYOUT
  const pinned = attackedCells(season, attacks)
  const swap = useCallback(
    (a: GridCell, b: GridCell) => {
      if (!season || !canSwap(season, layout, pinned, a, b)) return
      setStored(`${warId}${SEPARATOR}${layoutText(swapCells(layout, a, b))}`)
    },
    [season, layout, pinned, warId, setStored]
  )
  return { layout, pinned, swap }
}
