import userEvent from "@testing-library/user-event"
import type { i18n as I18n } from "i18next"
import { beforeAll, describe, expect, it, vi } from "vitest"

import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { render, screen, within } from "@/test/render"
import enQuest from "../../../../../public/locales/en/quest.json"

import type { QuestRankUp } from "../model/quest-prep"
import { QuestPrepList } from "./quest-prep-list"
import type { QuestPrepFarming, QuestPrepView } from "./quest-prep-list"

let i18n: I18n

const rankUp = (unitId: string, points: number): QuestRankUp => ({
  unitId,
  from: {
    unitId,
    rank: "Gold1",
    progressionIndex: "Legendary:RedThreeStars",
  },
  rank: "Diamond1",
  battles: [15, 16],
  points,
})

const ready = (
  rankUps: QuestRankUp[],
  deadline: { date: string; kind: "start" | "end" } | null = {
    date: "2026-12-16",
    kind: "start",
  }
): QuestPrepView => ({ status: "ready", rankUps, allClear: false, deadline })

function renderList(
  view: QuestPrepView,
  farming: (rankUp: QuestRankUp) => QuestPrepFarming = () => ({
    days: 3,
    date: "2026-12-12",
  }),
  goalOf: (rankUp: QuestRankUp) => string | null = () => null
) {
  const handlers = {
    onAddGoal: vi.fn(),
    onOpenGoal: vi.fn(),
    onSelectBattle: vi.fn(),
  }
  render(
    <QuestPrepList
      farmingOf={farming}
      goalOf={goalOf}
      nameOf={(id) => id.toUpperCase()}
      view={view}
      {...handlers}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
  return handlers
}

describe("QuestPrepList", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en", { en: { quest: enQuest } })
  })

  it("lists each rank-up with its points, battles, farming days and Add goal", async () => {
    const user = userEvent.setup()
    const handlers = renderList(ready([rankUp("ultraCalgar", 2400)]))
    const row = screen.getByTestId("quest-prep-row")
    expect(row).toHaveTextContent("ULTRACALGAR")
    expect(row).toHaveTextContent("+2,400 points")
    expect(row).toHaveTextContent("2 more battles:")
    expect(within(row).getByTestId("quest-prep-farming")).toHaveTextContent(
      /About 3 days of farming · ready /
    )
    expect(within(row).getByTestId("quest-prep-farming")).not.toHaveAttribute(
      "data-late"
    )
    await user.click(within(row).getByRole("button", { name: "B16" }))
    expect(handlers.onSelectBattle).toHaveBeenCalledWith(16)
    await user.click(within(row).getByRole("button", { name: "Add goal" }))
    expect(handlers.onAddGoal).toHaveBeenCalledWith(
      expect.objectContaining({ unitId: "ultraCalgar" })
    )
  })

  it("flags a chain that is ready only after the quest starts, and opens an existing goal", async () => {
    const user = userEvent.setup()
    const handlers = renderList(
      ready([rankUp("ultraCalgar", 2400)]),
      () => ({ days: 30, date: "2027-01-08" }),
      () => "goal-1"
    )
    const farming = screen.getByTestId("quest-prep-farming")
    expect(farming).toHaveAttribute("data-late", "true")
    expect(farming).toHaveTextContent("after the quest starts")
    await user.click(screen.getByRole("button", { name: "Open goal" }))
    expect(handlers.onOpenGoal).toHaveBeenCalledWith("goal-1")
  })

  it("shows five rank-ups until Show all", async () => {
    const user = userEvent.setup()
    renderList(
      ready(
        Array.from({ length: 7 }, (_, index) =>
          rankUp(`unit${index}`, 100 - index)
        )
      )
    )
    expect(screen.getAllByTestId("quest-prep-row")).toHaveLength(5)
    await user.click(screen.getByRole("button", { name: "Show all 7" }))
    expect(screen.getAllByTestId("quest-prep-row")).toHaveLength(7)
  })

  it("says when no rank-up helps", () => {
    renderList(ready([]))
    expect(screen.getByTestId("quest-prep-empty")).toHaveTextContent(
      "No single rank-up clears another battle."
    )
  })
})
