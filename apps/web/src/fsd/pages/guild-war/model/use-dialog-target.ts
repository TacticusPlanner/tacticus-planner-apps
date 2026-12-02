import { useState } from "react"
import type { Rarity } from "@workspace/game-domain"

import { asCell } from "../lib/battlefield"
import type { GridCell } from "../lib/battlefield"
import { zoneKindId } from "../lib/season"
import type { GuildWarSeason } from "../lib/season"
import { editRarities, editTarget } from "./attack-target"
import type { ZoneRarity } from "./attack-target"
import type { Selection } from "./offense"
import { pickRarity } from "./page-target"
import type { GuildWarAttack } from "./types"

/** What the Log attack dialog logs or edits: a new attack with the page's selection, at the
 *  page's zone and rarity (changing them there changes the page's too, so the next attack starts
 *  there), or a logged attack, whose zone and rarity can be changed there. */
export type LogAttackSubject =
  | {
      kind: "new"
      selection: Selection
      zoneId: string
      cell: GridCell | null
      rarities: readonly ZoneRarity[]
      target: ZoneRarity | undefined
      onZoneChange: (zoneId: string, cell: GridCell | null) => void
      onRarityChange: (rarity: Rarity) => void
    }
  | { kind: "edit"; attack: GuildWarAttack }

/**
 * The zone (with its battlefield cell) and defenders' rarity the dialog logs at, the rarities it
 * offers, and the zone, slot and cell it saves at: a new attack's are the page's; an edited
 * attack's start at its own (its zone as its kind) and change only for it (`editRarities`,
 * `editTarget`).
 */
export function useDialogTarget(
  subject: LogAttackSubject,
  season: GuildWarSeason | undefined,
  battlefieldLevel: number
) {
  const editing = subject.kind === "edit" ? subject.attack : null
  const [zoneId, setZoneId] = useState(() =>
    editing ? zoneKindId(season, editing.zoneId) : ""
  )
  const [cell, setCell] = useState<GridCell | null>(() =>
    editing ? asCell(editing.row, editing.column) : null
  )
  const [picked, setPicked] = useState<Rarity | undefined>(editing?.rarityCap)
  if (subject.kind === "new") {
    const { target } = subject
    return {
      zoneId: subject.zoneId,
      cell: subject.cell,
      rarities: subject.rarities,
      target,
      onZoneChange: subject.onZoneChange,
      onRarityChange: subject.onRarityChange,
      saveTarget: target && {
        zoneId: subject.zoneId,
        slot: target.slot,
        cell: subject.cell,
      },
    }
  }
  const rarities = editRarities(
    season,
    battlefieldLevel,
    subject.attack,
    zoneId
  )
  const target = pickRarity(rarities, picked)
  const saved = editTarget(subject.attack, season, zoneId, target)
  return {
    zoneId,
    cell,
    rarities,
    target,
    onZoneChange: (next: string, nextCell: GridCell | null) => {
      setZoneId(next)
      setCell(nextCell)
    },
    onRarityChange: setPicked,
    saveTarget: saved && { ...saved, cell },
  }
}
