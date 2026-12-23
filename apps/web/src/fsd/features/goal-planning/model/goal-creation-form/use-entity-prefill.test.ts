// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { Progression, Rank, UnitId } from "@workspace/game-domain"

import { useAscensionFields } from "./use-ascension-fields"
import { useAbilityFields, useRankFields } from "./use-create-goal-form"
import { useEntityPrefill } from "./use-entity-prefill"

const incisus = "spaceIncisus" as UnitId
const synced = {
  progressionIndex: "Rare:FourStars" as Progression,
  abilities: [{ level: 11 }, { level: 11 }],
}

function renderPrefill() {
  const ascensionPrefill = vi.fn()
  const abilityPrefill = vi.fn()
  const hook = renderHook(() => {
    const rankFields = useRankFields()
    const { resetPrefillGuard } = useEntityPrefill({
      entityId: incisus,
      maxAbilityLevel: 60,
      playerEntity: synced,
      rank: "Bronze2" as Rank,
      rankFields,
      upgradeFields: { prefillFrom: vi.fn(), followSynced: vi.fn() },
      ascensionFields: { prefillFrom: ascensionPrefill, followSynced: vi.fn() },
      abilityFields: { prefillFrom: abilityPrefill, followSynced: vi.fn() },
      setEnabledTypes: vi.fn(),
    })
    return { rankFields, resetPrefillGuard }
  })
  return { ...hook, ascensionPrefill, abilityPrefill }
}

describe("useEntityPrefill", () => {
  it("prefills the start fields from the synced unit", () => {
    const { result, ascensionPrefill, abilityPrefill } = renderPrefill()

    expect(result.current.rankFields.state.rankStart).toBe("Bronze2")
    expect(ascensionPrefill).toHaveBeenCalledWith("Rare:FourStars")
    expect(abilityPrefill).toHaveBeenCalledWith(11, 11)
  })

  it("does not prefill again on a re-render without a reset", () => {
    const { rerender, abilityPrefill } = renderPrefill()

    rerender()

    expect(abilityPrefill).toHaveBeenCalledTimes(1)
  })

  it("prefills again when the same unit is picked again after a reset", () => {
    const { result, abilityPrefill } = renderPrefill()

    // What handleEntityChange does when the already-selected unit is picked again (or the sheet
    // is reopened for it): the fields go back to their defaults and the guard is cleared, while
    // the entity id and its synced data stay the same.
    act(() => {
      result.current.rankFields.reset()
      result.current.resetPrefillGuard()
    })

    expect(result.current.rankFields.state.rankStart).toBe("Bronze2")
    expect(abilityPrefill).toHaveBeenCalledTimes(2)
  })
})

describe("useEntityPrefill after a later sync of the same unit", () => {
  type Unit = {
    rank: Rank
    progressionIndex: Progression
    abilities: { level: number }[]
  }
  const before: Unit = {
    rank: "Silver3",
    progressionIndex: "Epic:RedOneStar",
    abilities: [{ level: 29 }, { level: 24 }],
  }
  const after: Unit = {
    rank: "Gold1",
    progressionIndex: "Epic:RedTwoStars",
    abilities: [{ level: 30 }, { level: 25 }],
  }

  function renderSynced(
    initialProps: { unit: Unit | undefined } = { unit: before }
  ) {
    return renderHook(
      ({ unit }: { unit: Unit | undefined }) => {
        const rank = useRankFields()
        const ascension = useAscensionFields()
        const ability = useAbilityFields()
        useEntityPrefill({
          entityId: incisus,
          maxAbilityLevel: 60,
          playerEntity: unit,
          rank: unit?.rank,
          rankFields: rank,
          upgradeFields: { prefillFrom: vi.fn(), followSynced: vi.fn() },
          ascensionFields: ascension,
          abilityFields: ability,
          setEnabledTypes: vi.fn(),
        })
        return {
          rank: rank.state,
          ascension: ascension.state,
          ability: ability.state,
        }
      },
      { initialProps }
    )
  }

  it("moves the starts and keeps the targets the user picked", () => {
    const { result, rerender } = renderSynced()
    act(() => {
      result.current.rank.setRankEnd("Gold3")
      result.current.rank.setRankAdditionalTarget("Row1")
      result.current.ascension.setProgressionEnd("Legendary:RedThreeStars")
      result.current.ability.setAbilityActiveTarget(35)
      result.current.ability.setAbilityPassiveTarget(24)
    })

    rerender({ unit: after })

    expect(result.current.rank).toMatchObject({
      rankStart: "Gold1",
      rankEnd: "Gold3",
      rankAdditionalTarget: "Row1",
    })
    expect(result.current.ascension).toMatchObject({
      progressionStart: "Epic:RedTwoStars",
      progressionEnd: "Legendary:RedThreeStars",
    })
    // The passive track was left at its level, so it stays unadvanced at the new one.
    expect(result.current.ability).toMatchObject({
      abilityActiveStart: 30,
      abilityActiveTarget: 35,
      abilityPassiveStart: 25,
      abilityPassiveTarget: 25,
    })
  })

  it("moves a target the unit has passed to the next step", () => {
    const { result, rerender } = renderSynced()
    act(() => {
      result.current.rank.setRankAdditionalTarget("Row1")
      result.current.ascension.setProgressionEnd("Epic:RedTwoStars")
    })
    expect(result.current.rank.rankEnd).toBe("Gold1")

    rerender({ unit: after })

    expect(result.current.rank).toMatchObject({
      rankStart: "Gold1",
      rankEnd: "Gold2",
      rankAdditionalTarget: "None",
    })
    expect(result.current.ascension.progressionEnd).toBe("Epic:RedThreeStars")
  })

  it("moves a picked target rank the unit has just reached to the next step", () => {
    const { result, rerender } = renderSynced()
    act(() => result.current.rank.setRankEnd("Gold1"))

    rerender({ unit: after })

    expect(result.current.rank).toMatchObject({
      rankStart: "Gold1",
      rankEnd: "Gold2",
      rankAdditionalTarget: "None",
    })
  })

  it("keeps a picked target rank the unit has just reached when it has an additional target", () => {
    const { result, rerender } = renderSynced()
    act(() => {
      result.current.rank.setRankEnd("Gold1")
      result.current.rank.setRankAdditionalTarget("Row1")
    })

    rerender({ unit: after })

    expect(result.current.rank).toMatchObject({
      rankStart: "Gold1",
      rankEnd: "Gold1",
      rankAdditionalTarget: "Row1",
    })
  })

  it("keeps the additional target on the default rank when only other levels changed", () => {
    const { result, rerender } = renderSynced()
    act(() => result.current.rank.setRankAdditionalTarget("Row1"))

    rerender({ unit: { ...before, abilities: after.abilities } })

    expect(result.current.ability.abilityActiveStart).toBe(30)
    expect(result.current.rank).toMatchObject({
      rankEnd: "Gold1",
      rankAdditionalTarget: "Row1",
    })
  })

  it("moves both ability targets on when the unit has reached them", () => {
    const { result, rerender } = renderSynced()
    act(() => {
      result.current.ability.setAbilityActiveTarget(30)
      result.current.ability.setAbilityPassiveTarget(24)
    })

    rerender({ unit: after })

    expect(result.current.ability).toMatchObject({
      abilityActiveTarget: 31,
      abilityPassiveTarget: 26,
    })
  })

  it("keeps the draft of a unit picked as locked when a sync shows it as owned", () => {
    const { result, rerender } = renderSynced({ unit: undefined })
    act(() => {
      result.current.rank.setRankEnd("Silver1")
      result.current.rank.setRankAdditionalTarget("Row1")
      result.current.ability.setAbilityActiveTarget(20)
      result.current.ability.setAbilityPassiveTarget(15)
    })

    rerender({
      unit: {
        rank: "Bronze1",
        progressionIndex: "Rare:FourStars",
        abilities: [{ level: 8 }, { level: 7 }],
      },
    })

    expect(result.current.rank).toMatchObject({
      rankStart: "Bronze1",
      rankEnd: "Silver1",
      rankAdditionalTarget: "Row1",
    })
    expect(result.current.ability).toMatchObject({
      abilityActiveStart: 8,
      abilityActiveTarget: 20,
      abilityPassiveStart: 7,
      abilityPassiveTarget: 15,
    })
  })
})
