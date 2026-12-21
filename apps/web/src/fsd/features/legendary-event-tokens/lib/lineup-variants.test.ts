import { describe, expect, it } from "vitest"

import type { LegendaryEventUnit } from "@/entities/legendary-event"
import { legendaryEventCharacters } from "@/test/fixtures/legendary-event-characters"
import { utharEvent } from "@/test/fixtures/legendary-events"

import { buildTokenPlanView } from "./token-plan-view"
import { required } from "@/shared/lib"
import type { TokenPlanReady, TokenPlanViewInput } from "./token-plan-view"
import {
  workedPlan,
  workedTeams,
  workedViewInput,
} from "./token-plan-view.fixtures"

const unitsById = new Map<string, LegendaryEventUnit>(
  legendaryEventCharacters.map((unit) => [
    unit.id,
    unit as unknown as LegendaryEventUnit,
  ])
)

const five = required(workedTeams[0], "Five")
const CHAOS = ["blackAbaddon", "blackHaarken"]
const roster = new Map(
  [...five.memberUnitIds, ...CHAOS].map((id) => [id, { id }])
)

// Five lineups clear through battle 5 for sure (6 at the headline); a lineup with both Chaos units
// only through battle 4.
const estimateTeam = (memberUnitIds: readonly string[]) =>
  memberUnitIds.length === 5
    ? {
        depth: 6,
        sureDepth: CHAOS.every((id) => memberUnitIds.includes(id)) ? 4 : 5,
        stretchDepth: 7,
      }
    : null

function view(): TokenPlanReady {
  const input: TokenPlanViewInput = workedViewInput({
    plan: {
      enabled: true,
      status: "success",
      data: workedPlan(
        // Five plays no objective here, so any non-Xenos unit keeps its cells.
        [{ ...five, objectiveIndexes: [] }],
        {
          runs: [
            {
              run: 2,
              regularMissions: 10,
              premiumMissions: 0,
              bundlePurchased: false,
              closeShards: 0,
              // The first five are done: "Use 20 abilities with Chaos" is current.
              completedRegularMissions: [0, 1, 2, 3, 4],
              completedPremiumMissions: [],
              updatedAt: "2026-10-15T00:00:00Z",
            },
          ],
        }
      ),
    },
    estimates: {
      kind: "ready",
      byLane: {
        alpha: {
          team: estimateTeam,
          unit: (id) => ({ power: id === "blackAbaddon" ? 2 : 1 }),
          inputs: { roster },
        },
        beta: { team: () => null },
        gamma: { team: () => null },
      },
    },
    missions: {
      event: utharEvent,
      unitsById,
      enemiesOf: () => undefined,
    },
  })
  const result = buildTokenPlanView(input)
  expect(result.kind).toBe("ready")
  return result as TokenPlanReady
}

describe("Missions order swaps", () => {
  it("swaps Chaos units in on safe clears only, as far as each battle stays a safe clear", () => {
    const order = required(view().missionOrder, "the Missions order")
    const swapsByBattle = order.tokens.map((token) => [
      token.battleIndex + 1,
      (token.lineupSwaps ?? []).map((swap) => swap.in),
    ])

    expect(swapsByBattle).toEqual([
      // Battles 3 and 4 stay safe with both Chaos units in.
      [3, ["blackAbaddon", "blackHaarken"]],
      [4, ["blackAbaddon", "blackHaarken"]],
      // Battle 5 is a safe clear only with one of them.
      [5, ["blackAbaddon"]],
      // Battle 6 is a likely clear: no swap.
      [6, []],
    ])
    expect(order.steps[0]).toEqual([
      expect.objectContaining({ gained: 2, needed: 20 }),
    ])
  })
})
