import { describe, expect, it } from "vitest"
import type {
  LinkGuildWarMap,
  LinkGuildWarMapSlot,
  LinkGuildWarMapZone,
} from "@workspace/link-extractor"

import { frontLineRows, myDefense, zoneProgress } from "./war-map"

const slot = (defeated: boolean): LinkGuildWarMapSlot => ({
  slot: 0,
  units: [],
  mow: null,
  attempts: defeated ? 1 : 0,
  unitsLost: 0,
  defeated,
  defeatedByYou: false,
  inBattle: false,
})

const zone = (
  row: number,
  column: number,
  halves: LinkGuildWarMapZone["halves"] = []
): LinkGuildWarMapZone => ({
  row,
  column,
  zoneType: "Armoury",
  boardId: "LHE_Desert_03",
  revealed: true,
  buffs: [],
  halves,
})

describe("war map", () => {
  it("counts a zone's beaten slots over both halves", () => {
    expect(
      zoneProgress(
        zone(2, 1, [
          { yours: false, slots: [slot(true), slot(false)] },
          { yours: false, slots: [slot(true)] },
        ])
      )
    ).toEqual({ beaten: 2, total: 3 })
  })

  it("orders rows from HQ down to the trenches, columns left to right", () => {
    const rows = frontLineRows([zone(0, 1), zone(4, 0), zone(0, 0)])

    expect(rows.map((row) => row.map((entry) => entry.row))).toEqual([
      [4],
      [0, 0],
    ])
    expect(rows[1]?.map((entry) => entry.column)).toEqual([0, 1])
  })

  it("lists the halves you defend", () => {
    const yours = zone(1, 0, [
      { yours: false, slots: [slot(true)] },
      { yours: true, slots: [slot(true), slot(false)] },
    ])
    const map = {
      ours: { zones: [yours, zone(1, 1)] },
    } as unknown as LinkGuildWarMap

    expect(myDefense(map)).toEqual([
      { zone: yours, slots: yours.halves[1]?.slots, beaten: 1 },
    ])
  })
})
