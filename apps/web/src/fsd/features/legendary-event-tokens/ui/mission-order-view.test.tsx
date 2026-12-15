import type { i18n as I18n } from "i18next"
import { beforeAll, describe, expect, it } from "vitest"

import { eventMissions } from "@/entities/legendary-event"
import { utharEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { render, screen } from "@/test/render"

import { TokenMissionSteps } from "./mission-order-view"

let i18n: I18n

// Uthar regular 8: "Defeat 15 waves…, Deal 25k Psychic damage".
const psychicDamage = {
  track: "regular" as const,
  mission: eventMissions(utharEvent, "regular").find(
    (mission) => mission.index === 8
  )!,
}

describe("TokenMissionSteps", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("shows a damage mission's damage and waves", () => {
    render(
      <TokenMissionSteps
        steps={[
          {
            ref: psychicDamage,
            total: 12_500,
            gained: 12_500,
            needed: 25_000,
            completes: false,
            estimate: true,
            waves: { total: 6, needed: 15, gained: 6 },
          },
        ]}
      />,
      { wrapper: i18nWrapper(i18n) }
    )

    expect(
      screen.getByText(
        "Deal 25,000 Psychic damage and defeat 15 waves 12,500/25,000 damage, 6/15 waves"
      )
    ).toBeInTheDocument()
  })
})
