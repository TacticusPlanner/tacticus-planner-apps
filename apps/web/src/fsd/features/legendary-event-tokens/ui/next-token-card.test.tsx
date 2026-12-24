import type { i18n as I18n } from "i18next"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { eventMissions } from "@/entities/legendary-event"
import { utharEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"

import { mark } from "../lib/token-plan.fixtures"
import { buildTokenPlanView } from "../lib/token-plan-view"
import type { TokenPlanView, TokenPlanViewInput } from "../lib/token-plan-view"
import {
  UTHAR_RUN_STARTS,
  betweenRunsInput,
  inRun,
  utharShortTeam,
  workedPlan,
  workedTeams,
  workedViewInput,
} from "../lib/token-plan-view.fixtures"
import { useTokenPlan } from "../model/use-token-plan"
import { BattleInfoContext } from "./battle-info-context"
import { NextTokenCard } from "./next-token-card"
import { TokenPlanList } from "./token-plan-list"
import { readPreference, storedPreference } from "@/shared/lib"

const capture = vi.hoisted(() => vi.fn())
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent: capture }),
}))
vi.mock("@/shared/unit-name", () => ({
  useUnitName: () => (_type: string | null, id: string | null) => id ?? "",
  useUnitSearchNames: () => () => [],
}))

let i18n: I18n
const onMarkToken = vi.fn()
const onStopTeam = vi.fn()
const onBonusMiss = vi.fn()
const onTokenShown = vi.fn()
const onOpenTeams = vi.fn()

function renderCard(
  view: TokenPlanView,
  {
    isMobile = false,
    canMark = true,
    onViewPlan,
    missionsInput,
  }: {
    isMobile?: boolean
    canMark?: boolean
    onViewPlan?: () => void
    missionsInput?: React.ReactNode
  } = {}
) {
  return render(
    <NextTokenCard
      event={utharEvent}
      eventId="votanUthar"
      isMobile={isMobile}
      onMarkToken={canMark ? onMarkToken : undefined}
      onStopTeam={canMark ? onStopTeam : undefined}
      onBonusMiss={canMark ? onBonusMiss : undefined}
      onTokenShown={canMark ? onTokenShown : undefined}
      onOpenTeams={onOpenTeams}
      missionsInput={missionsInput}
      onViewPlan={onViewPlan}
      view={view}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
}

/** The card and the Token plan over the page's hook, so team names resolve as on the page. */
function PlannedSections({ input }: { input: TokenPlanViewInput }) {
  const view = useTokenPlan(input)
  return (
    <>
      <NextTokenCard
        event={utharEvent}
        eventId="votanUthar"
        isMobile={false}
        onMarkToken={onMarkToken}
        onOpenTeams={onOpenTeams}
        view={view}
      />
      <TokenPlanList
        event={utharEvent}
        eventId="votanUthar"
        isMobile={false}
        view={view}
      />
    </>
  )
}

/** Uthar Alpha's team as the V1 import stored it: named "alpha", covering Max 2 Hits and Melee. */
const importedAlpha = {
  ...workedTeams[1]!,
  id: "imported",
  name: "alpha",
  sortOrder: 0,
  objectiveIndexes: [2, 3],
}

/** Whether `second` comes after `first` in the document. */
const follows = (first?: HTMLElement, second?: HTMLElement) =>
  first && second
    ? first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
    : 0

/** The hidden Order switch that holds its place while the plan loads. */
const placeholder = () => screen.queryByTestId("next-token-order-placeholder")

/** A bonus attempt on Alpha for the card's bonus tests. */
const attempt = (
  teamId: string,
  battleIndex: number,
  chance: number | null
) => ({
  laneId: "alpha" as const,
  battleIndex,
  teamId,
  teamName: teamId === "five" ? "Five" : "Melee",
  clearedIds: [0, 1],
  points: 400,
  maybe: false,
  chance,
})

const bonusView = (): TokenPlanView => ({
  ...(buildTokenPlanView(workedViewInput()) as Extract<
    TokenPlanView,
    { kind: "ready" }
  >),
  next: null,
  empty: { kind: "nothingLeft", laneId: "gamma", points: 3910 },
  bonus: {
    attempts: [attempt("melee", 5, 0.32), attempt("five", 6, 0.12)],
    spareTokens: 19,
  },
})

const withMarks = (annotations: ReturnType<typeof mark>[]) =>
  buildTokenPlanView(
    workedViewInput({
      plan: {
        enabled: true,
        status: "success",
        data: workedPlan(workedTeams, { annotations }),
      },
    })
  )

describe("NextTokenCard", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(() => {
    localStorage.clear()
    capture.mockReset()
    onMarkToken.mockReset()
    onStopTeam.mockReset()
    onTokenShown.mockReset()
    onOpenTeams.mockReset()
  })

  it("leads the token with the battle as its heading, then the cells and the team", () => {
    renderCard(buildTokenPlanView(workedViewInput()))

    const view = screen.getByTestId("next-token-view")
    const battle = within(view).getByRole("heading", { level: 3 })
    expect(battle).toHaveTextContent("Battle 3")
    // The lane and the token's place in the run sit above it (feedback Dec 10, run tab A).
    expect(screen.getByTestId("next-token-position")).toHaveTextContent(
      /^Alpha · token 1 of \d+$/
    )
    expect(battle).toBe(screen.getByTestId("next-token-battle"))
    // Each part follows the one before it: battle, cells, team, reason.
    const [battleTitle, cells, team, reason] = [
      "next-token-battle",
      "token-objectives",
      "next-token-team",
      "next-token-reason",
    ].map((id) => within(view).getAllByTestId(id)[0])
    expect(follows(battleTitle, cells)).toBeTruthy()
    expect(follows(cells, team)).toBeTruthy()
    expect(follows(team, reason)).toBeTruthy()
  })

  it("never truncates the battle number in the title (REQ-338)", () => {
    render(
      <BattleInfoContext value={vi.fn()}>
        <NextTokenCard
          event={utharEvent}
          eventId="votanUthar"
          isMobile
          onMarkToken={onMarkToken}
          onOpenTeams={onOpenTeams}
          view={buildTokenPlanView(workedViewInput())}
        />
      </BattleInfoContext>,
      { wrapper: i18nWrapper(i18n) }
    )

    const title = within(screen.getByTestId("next-token-battle"))
    expect(title.getByText("Battle 3")).not.toHaveClass("truncate")
  })

  it("shows the worked example's next token", () => {
    renderCard(buildTokenPlanView(workedViewInput()))

    expect(screen.getByTestId("next-token-team")).toHaveTextContent("Melee")
    // The team as the board's tiles (feedback Dec 10, run tab A).
    expect(
      within(screen.getByTestId("next-token-team-details"))
        .getAllByTestId("event-board-unit")
        .map((tile) => tile.dataset.unitId)
    ).toEqual(["ultraCalgar", "ultraTitus", "ultraApothecary"])
    expect(screen.getByTestId("next-token-battle")).toHaveTextContent(
      "Battle 3"
    )
    expect(screen.getByTestId("next-token-points")).toHaveTextContent(
      "+240 points"
    )
    // The first objectives list is the next token's; the rest belong to the tokens up next.
    const objectives = within(screen.getAllByTestId("token-objectives")[0]!)
      .getAllByRole("listitem")
      .map((item) => item.dataset.objective)
    expect(objectives).toEqual(["0", "1", "4"])
    expect(screen.getByTestId("next-token-reason")).toHaveTextContent(
      "Most points available now"
    )
    expect(capture).toHaveBeenCalledWith({
      type: "legendary_event_next_token_shown",
      eventId: "votanUthar",
      state: "token",
      planLength: 6,
      tokensLeftOver: 94,
    })
  })

  it("says how sure an estimated team's clear is, and nothing for a manual depth", () => {
    const view = buildTokenPlanView(workedViewInput())
    if (view.kind !== "ready" || !view.next) throw new Error("no next token")
    const { unmount } = renderCard(view)
    expect(screen.queryByTestId("next-token-clear-band")).toBeNull()
    unmount()

    // Five's token on battle 6: estimated depth 6, sure through 5.
    const fiveIndex = view.plan.tokens.findIndex(
      (token) => token.teamId === "five"
    )
    renderCard({
      ...view,
      next: {
        ...view.next,
        index: fiveIndex,
        token: view.plan.tokens[fiveIndex]!,
      },
    })
    const band = screen.getByTestId("next-token-clear-band")
    expect(band).toHaveAttribute("data-band", "likely")
    expect(band).toHaveTextContent(
      "Above your safe depth (5): may need a retry"
    )
  })

  it("offers Try another team only on a likely clear, ending the team after the battle before", () => {
    const view = buildTokenPlanView(workedViewInput())
    if (view.kind !== "ready" || !view.next) throw new Error("no next token")
    const { unmount } = renderCard(view)
    expect(screen.queryByTestId("next-token-stop")).toBeNull()
    unmount()

    const fiveIndex = view.plan.tokens.findIndex(
      (token) => token.teamId === "five"
    )
    const five = { ...view.plan.tokens[fiveIndex]!, playableNow: true }
    renderCard({
      ...view,
      next: { ...view.next, index: fiveIndex, token: five },
    })
    expect(screen.getByTestId("next-token-stop")).toHaveTextContent(
      "Try another teamNot tried: end this team here"
    )
    fireEvent.click(screen.getByTestId("next-token-stop"))

    expect(onStopTeam).toHaveBeenCalledWith(five.laneId, 5, "five", "Five")
    expect(onMarkToken).not.toHaveBeenCalled()
  })

  it("lists the tokens after it, one row per run of a team's battles, with View all opening the run's plan", () => {
    const onViewPlan = vi.fn()
    renderCard(buildTokenPlanView(workedViewInput()), { onViewPlan })
    const upNext = within(screen.getByTestId("next-token-up-next"))

    // Melee's battles 4–5 share a row (LE audit 4, R9): five tokens, four rows.
    const rows = upNext.getAllByTestId("up-next-row")
    expect(rows.map((row) => row.dataset.size)).toEqual(["2", "1", "1", "1"])
    // The count is this run's tokens, as the Plan tab's run header counts them.
    fireEvent.click(
      upNext.getByRole("button", { name: "View this run's 6 planned tokens" })
    )
    expect(onViewPlan).toHaveBeenCalledOnce()
  })

  it("shows each token up next as a table row with its battle, team and points", () => {
    const view = buildTokenPlanView(workedViewInput())
    renderCard(view)
    const table = screen.getByTestId("up-next-table")
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((cell) => cell.textContent)

    expect(headers).toEqual([
      "#",
      "Battle",
      "Clears",
      "Team",
      "Points",
      "Total",
    ])
    const [, single] = within(table).getAllByTestId("up-next-row")
    if (view.kind !== "ready" || !view.next) throw new Error("no plan")
    const token = view.plan.tokens[view.next.index + 3]
    if (!single || !token) throw new Error("no token up next")
    expect(single).toHaveAttribute("data-index", String(view.next.index + 3))
    expect(single).toHaveTextContent(`Alpha · Battle ${token.battleIndex + 1}`)
    expect(within(single).getByTestId("up-next-team-name")).toHaveTextContent(
      token.teamName
    )
    expect(
      within(single).getByRole("button", {
        name: `Show the units of ${token.teamName}`,
      })
    ).toBeInTheDocument()
    expect(single).toHaveTextContent(`+${token.points}`)
  })

  it("groups a team's next battles into one row with their summed points (LE audit 4, R9)", () => {
    const view = buildTokenPlanView(workedViewInput())
    renderCard(view, { isMobile: true })
    if (view.kind !== "ready" || !view.next) throw new Error("no plan")
    const [group] = screen.getAllByTestId("up-next-row")
    const tokens = view.plan.tokens.slice(1, 3)
    if (!group) throw new Error("no row")

    expect(group).toHaveTextContent("Alpha · Battles 4–5")
    expect(within(group).getByTestId("up-next-group-size")).toHaveTextContent(
      "2 tokens"
    )
    expect(group).toHaveTextContent(
      `+${tokens.reduce((sum, token) => sum + token.points, 0)}`
    )
    expect(group).toHaveTextContent("2–3")
  })

  it("tags likely clears up next, and lists them last in Safe first order", () => {
    renderCard(buildTokenPlanView(workedViewInput()))
    const fiveRow = () => {
      const row = screen
        .getAllByTestId("up-next-row")
        .find((entry) => entry.dataset.team === "five")
      if (!row) throw new Error("no Five row")
      return row
    }

    // Five's battle 6 is past its safe depth of 5; Melee's rows are safe (manual depth).
    expect(within(fiveRow()).getByTestId("up-next-likely")).toHaveTextContent(
      "Likely clear"
    )
    expect(screen.getAllByTestId("up-next-likely")).toHaveLength(1)
    expect(screen.getAllByTestId("up-next-row").at(-1)).not.toBe(fiveRow())

    fireEvent.click(screen.getByRole("radio", { name: "Safe first" }))

    expect(screen.getAllByTestId("up-next-row").at(-1)).toBe(fiveRow())
    expect(screen.getByTestId("next-token-battle")).toHaveTextContent(
      "Battle 3"
    )
    expect(
      readPreference(storedPreference("legendaryEvents", "safeFirstOrder"))
    ).toBe(true)
  })

  it("keeps three columns on a phone, the team and cells under the battle", () => {
    renderCard(buildTokenPlanView(workedViewInput()), { isMobile: true })
    const table = screen.getByTestId("up-next-table")

    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent)
    ).toEqual(["#", "Battle", "Points"])
    expect(within(table).queryByTestId("up-next-team-name")).toBeNull()
    expect(within(table).getAllByTestId("up-next-team").length).toBe(4)
  })

  it("skips a flagged token and battles not playable yet", () => {
    renderCard(withMarks([mark(2, 4, "maybeClear")]))

    expect(screen.getByTestId("next-token-battle")).toHaveTextContent(
      "Battle 2"
    )
    expect(screen.getByTestId("next-token-points")).toHaveTextContent("+140")
    expect(screen.getByTestId("next-token-reason")).toHaveTextContent(
      "Most points among battles you can play now"
    )
  })

  it("reports the shown token once per battle and team, not on re-renders", () => {
    const view = buildTokenPlanView(workedViewInput())
    if (view.kind !== "ready" || !view.next) throw new Error("no next token")
    const { rerender } = renderCard(view)
    expect(onTokenShown).toHaveBeenCalledExactlyOnceWith(view.next.token)

    rerender(
      <NextTokenCard
        event={utharEvent}
        eventId="votanUthar"
        isMobile={false}
        onMarkToken={onMarkToken}
        onOpenTeams={onOpenTeams}
        onTokenShown={onTokenShown}
        view={{
          ...view,
          next: { ...view.next, token: { ...view.next.token } },
        }}
      />
    )
    expect(onTokenShown).toHaveBeenCalledOnce()
  })

  it("reports the same token again when the run changes", () => {
    const view = buildTokenPlanView(workedViewInput())
    if (view.kind !== "ready" || !view.next) throw new Error("no next token")
    const card = (run: number) => (
      <NextTokenCard
        event={utharEvent}
        eventId="votanUthar"
        isMobile={false}
        onMarkToken={onMarkToken}
        onOpenTeams={onOpenTeams}
        onTokenShown={onTokenShown}
        run={run}
        view={view}
      />
    )
    const { rerender } = render(card(1), { wrapper: i18nWrapper(i18n) })
    rerender(card(2))
    expect(onTokenShown).toHaveBeenCalledTimes(2)
  })

  it("reports no shown token while marks cannot be written", () => {
    renderCard(buildTokenPlanView(workedViewInput()), { canMark: false })
    expect(onTokenShown).not.toHaveBeenCalled()
  })

  it("marks every cleared cell Stop here, explaining it ends the lost team (REQ-305)", () => {
    renderCard(buildTokenPlanView(workedViewInput()))

    fireEvent.click(
      screen.getByRole("button", {
        name: "Stop here: Melee can't win Alpha battle 3. Ends it after battle 2, and marks the battle Stop here only when no other team reaches it",
      })
    )
    const button = screen.getByTestId("next-token-could-not")
    expect(button).toHaveTextContent("Stop hereLost: end this team here")
    expect(within(button).getByTestId("annotation-mark-icon")).toHaveAttribute(
      "data-mark",
      "stopHere"
    )

    expect(onMarkToken).toHaveBeenCalledWith(
      "alpha",
      2,
      [0, 1, 4],
      "stopHere",
      expect.any(String),
      expect.any(String)
    )
  })

  it("names Stop here on battle 1 after the objectives it drops", () => {
    const view = buildTokenPlanView(workedViewInput())
    if (view.kind !== "ready" || !view.next) throw new Error("no next token")
    renderCard({
      ...view,
      next: { ...view.next, token: { ...view.next.token, battleIndex: 0 } },
    })

    const button = screen.getByRole("button", {
      name: "Stop here: Melee can't clear these objectives on Alpha battle 1. Drops them from the team",
    })
    expect(button).toHaveTextContent("Stop hereLost: drop these objectives")
  })

  it("marks the objective cells Maybe clear, explaining every team plays other battles first (REQ-305)", () => {
    renderCard(buildTokenPlanView(workedViewInput()))

    fireEvent.click(
      screen.getByRole("button", {
        name: "Maybe clear: Melee might win Alpha battle 3 on a retry. Marks the battle, so every team plays other battles first",
      })
    )
    const button = screen.getByTestId("next-token-partly")
    expect(button).toHaveTextContent("Maybe clearRetry later · all teams wait")
    expect(within(button).getByTestId("annotation-mark-icon")).toHaveAttribute(
      "data-mark",
      "maybeClear"
    )

    expect(onMarkToken).toHaveBeenCalledWith(
      "alpha",
      2,
      [1, 4],
      "maybeClear",
      expect.any(String),
      expect.any(String)
    )
  })

  it("stacks touch-sized actions on mobile", () => {
    renderCard(buildTokenPlanView(workedViewInput()), { isMobile: true })

    expect(screen.getByTestId("next-token-partly")).toHaveClass(
      "min-h-11",
      "w-full"
    )
  })

  it("hides the actions while marks cannot be written", () => {
    renderCard(buildTokenPlanView(workedViewInput()), { canMark: false })

    expect(screen.queryByTestId("next-token-partly")).toBeNull()
  })

  it("adds the next run and hides the actions for Uthar between runs", () => {
    renderCard(buildTokenPlanView(betweenRunsInput(UTHAR_RUN_STARTS)))

    expect(screen.getByTestId("next-token-reason")).toHaveTextContent(
      /for when run 3 starts$/
    )
    expect(screen.queryByTestId("next-token-could-not")).toBeNull()
  })

  it("names no run when the run is unknown (progress, no dates)", () => {
    renderCard(buildTokenPlanView(betweenRunsInput([])))

    const reason = screen.getByTestId("next-token-reason")
    expect(reason).toHaveTextContent(/for when the next run starts$/)
    expect(reason.textContent).not.toMatch(/run \d/)
  })

  it("links an empty state to the lane's Teams section", () => {
    renderCard(
      buildTokenPlanView(
        workedViewInput({
          plan: { enabled: true, status: "success", data: workedPlan([]) },
        })
      )
    )

    expect(screen.getByTestId("next-token-empty")).toHaveTextContent(
      "Create a team to get a token plan"
    )
    fireEvent.click(screen.getByRole("button", { name: "Create team" }))
    expect(onOpenTeams).toHaveBeenCalledWith("alpha", undefined)
  })

  it("asks for a team on Alpha when its only team is incomplete", () => {
    renderCard(
      buildTokenPlanView(
        workedViewInput({
          plan: {
            enabled: true,
            status: "success",
            data: workedPlan([utharShortTeam]),
          },
        })
      )
    )

    expect(screen.getByTestId("next-token-empty")).toHaveTextContent(
      "Create a team to get a token plan"
    )
    expect(screen.getByTestId("next-token-noTeams")).toHaveTextContent(
      "Create team"
    )
  })

  it("links a team without depth to its card", () => {
    renderCard(
      buildTokenPlanView(
        workedViewInput({ estimates: { kind: "hidden" }, resolution: inRun(1) })
      )
    )

    expect(screen.getByTestId("next-token-empty")).toHaveTextContent(
      "Set how far Five clears"
    )
    fireEvent.click(screen.getByRole("button", { name: "Open team" }))
    expect(onOpenTeams).toHaveBeenCalledWith("alpha", "five")
  })

  it("names a team stored under its lane id by its objectives in the depth prompt", () => {
    render(
      <PlannedSections
        input={workedViewInput({
          estimates: { kind: "hidden" },
          resolution: inRun(1),
          plan: {
            enabled: true,
            status: "success",
            data: workedPlan([importedAlpha]),
          },
        })}
      />,
      { wrapper: i18nWrapper(i18n) }
    )

    expect(screen.getByTestId("next-token-empty")).toHaveTextContent(
      "Set how far Alpha · Max 2 hits · Melee clears"
    )
  })

  it("names that team by its objectives on the token and in the Token plan groups", () => {
    render(
      <PlannedSections
        input={workedViewInput({
          plan: {
            enabled: true,
            status: "success",
            data: workedPlan([importedAlpha]),
          },
        })}
      />,
      { wrapper: i18nWrapper(i18n) }
    )

    expect(screen.getByTestId("next-token-view")).toHaveTextContent(
      "Alpha · Max 2 hits · Melee"
    )
    fireEvent.click(screen.getByTestId("token-plan-toggle"))
    expect(
      screen
        .getAllByTestId("token-plan-group")
        .map((group) => group.querySelector("h4")?.textContent)
    ).toEqual(["Alpha · Max 2 hits · Melee"])
  })

  it("reads the nothing-left state with the lane's points left", () => {
    renderCard({
      ...(buildTokenPlanView(workedViewInput()) as Extract<
        TokenPlanView,
        { kind: "ready" }
      >),
      next: null,
      empty: { kind: "nothingLeft", laneId: "gamma", points: 9124 },
    })

    expect(screen.getByTestId("next-token-empty")).toHaveTextContent(
      "Your teams have nothing left to clear · 9,124 points left in Gamma"
    )
    expect(screen.getByTestId("next-token-nothingLeft")).toHaveTextContent(
      "Go to Teams"
    )
  })

  describe("bonus attempts", () => {
    it("shows the best try past the estimate with its chance instead of the empty state", () => {
      renderCard(bonusView())

      expect(screen.queryByTestId("next-token-empty")).not.toBeInTheDocument()
      const token = screen.getByTestId("next-token-view")
      expect(token).toHaveAttribute("data-team", "melee")
      expect(screen.getByTestId("next-token-battle")).toHaveTextContent(
        "Battle 6"
      )
      expect(screen.getByTestId("next-token-chance")).toHaveTextContent(
        "About 30% to clear"
      )
      expect(screen.getByTestId("next-token-reason")).toHaveTextContent(
        "Bonus try past the estimate · 19 spare tokens this run"
      )
      expect(
        screen.queryByTestId("next-token-clear-band")
      ).not.toBeInTheDocument()
      // Maybe clear and Stop here don't apply to a battle past the team's depth.
      expect(screen.queryByTestId("next-token-partly")).not.toBeInTheDocument()
      const rows = screen.getAllByTestId("next-token-bonus-row")
      expect(rows).toHaveLength(1)
      expect(rows[0]).toHaveTextContent("Alpha battle 7")
      expect(rows[0]).toHaveTextContent("Five · about 10%")
    })

    it("reports Didn't clear for the shown attempt", () => {
      renderCard(bonusView())

      fireEvent.click(
        screen.getByRole("button", {
          name: "Didn't clear: Melee on Alpha battle 6. Show the next try",
        })
      )
      expect(onBonusMiss).toHaveBeenCalledWith(
        expect.objectContaining({ teamId: "melee", battleIndex: 5 })
      )
    })

    it("offers no Didn't clear while marks can't be written", () => {
      renderCard(bonusView(), { canMark: false })

      expect(screen.getByTestId("next-token-bonus")).toBeInTheDocument()
      expect(
        screen.queryByTestId("next-token-bonus-miss")
      ).not.toBeInTheDocument()
    })
  })

  it.each([
    ["unavailable", "next-token-unavailable"],
    ["planError", "next-token-plan-error"],
    ["loading", "next-token-loading"],
  ] as const)("renders the %s state", (kind, testId) => {
    renderCard({ kind })

    expect(screen.getByTestId(testId)).toBeInTheDocument()
  })

  describe("while the plan loads", () => {
    it("holds the Order switch's place and the lane border, unseen", () => {
      renderCard({ kind: "loading" }, { isMobile: true })

      // The switch itself, so it wraps where the real one does.
      expect(placeholder()).toHaveTextContent("Missions")
      expect(placeholder()).toHaveAttribute("aria-hidden", "true")
      expect(screen.getByTestId("next-token-card")).toHaveClass(
        "border-t-4",
        "border-t-transparent"
      )
    })

    const noTeamsView = buildTokenPlanView(
      workedViewInput({
        plan: {
          enabled: true,
          status: "success",
          data: { ...workedPlan(), teams: [] },
        },
      })
    )

    it("draws the shape the event's card last had", () => {
      renderCard(noTeamsView).unmount()
      renderCard({ kind: "loading" }, { isMobile: true })

      expect(placeholder()).not.toBeInTheDocument()
    })
  })

  it("renders nothing when hidden", () => {
    renderCard({ kind: "hidden" })

    expect(screen.queryByTestId("legendary-event-next-token")).toBeNull()
  })

  describe("Points / Missions switch", () => {
    // Uthar regular 2: "Defeat 75 AdMechs".
    const admech = {
      track: "regular" as const,
      mission: eventMissions(utharEvent, "regular").find(
        (mission) => mission.index === 2
      )!,
    }
    const withMissionOrder = (): TokenPlanView => {
      const view = buildTokenPlanView(workedViewInput())
      if (view.kind !== "ready") throw new Error("worked view is not ready")
      // Missions order puts Alpha battle 2's token first.
      const second = view.plan.tokens.findIndex(
        (token) => token.laneId === "alpha" && token.battleIndex === 1
      )
      const tokens = [
        view.plan.tokens[second]!,
        ...view.plan.tokens.filter((_, index) => index !== second),
      ]
      return {
        ...view,
        missionOrder: {
          tokens,
          markers: [],
          nextProgress: [],
          steps: tokens.map(() => [
            {
              ref: admech,
              total: 75,
              gained: 75,
              needed: 75,
              completes: true,
              estimate: false,
            },
          ]),
          runs: [],
        },
      }
    }

    it("reads the plan in Missions order with the run's mission ticks", () => {
      renderCard(withMissionOrder(), {
        missionsInput: <p data-testid="ticks">ticks</p>,
      })
      expect(screen.getByTestId("next-token-battle")).toHaveTextContent(
        "Battle 3"
      )
      expect(screen.queryByTestId("ticks")).toBeNull()

      fireEvent.click(screen.getByRole("radio", { name: "Missions" }))

      expect(screen.getByTestId("next-token-battle")).toHaveTextContent(
        "Battle 2"
      )
      fireEvent.click(screen.getByTestId("next-token-progresses"))
      expect(
        screen.getByTestId("next-token-progresses-mission")
      ).toHaveTextContent(/Defeat 75 .*\+75 · done/)
      expect(screen.getByTestId("next-token-reason")).toHaveTextContent(
        "Finishes the current mission in the fewest battles"
      )
      expect(screen.getByTestId("ticks")).toBeInTheDocument()
      const upNext = within(screen.getByTestId("next-token-up-next"))
      expect(upNext.getAllByTestId("up-next-row")).toHaveLength(5)
      expect(
        readPreference(storedPreference("legendaryEvents", "missionsOrder"))
      ).toBe(true)
    })

    it("shows the lineup a Missions order token swaps in", () => {
      const view = withMissionOrder()
      if (view.kind !== "ready" || !view.missionOrder)
        throw new Error("no order")
      const [first, ...rest] = view.missionOrder.tokens
      if (!first) throw new Error("empty order")
      const swapped = {
        ...first,
        lineupSwaps: [{ out: "ultraTitus", in: "bloodIntercessor" }],
      }
      renderCard({
        ...view,
        missionOrder: { ...view.missionOrder, tokens: [swapped, ...rest] },
      })

      fireEvent.click(screen.getByRole("radio", { name: "Missions" }))

      expect(screen.getByTestId("next-token-swaps")).toHaveTextContent(
        "Swaps for this battle: ultraTitus → bloodIntercessor"
      )
      const tiles = within(screen.getByTestId("next-token-team-details"))
        .getAllByRole("listitem")
        .filter((tile) => tile.dataset.swapped === "true")
      expect(tiles).toHaveLength(1)
    })

    it("has no switch without a Missions order", () => {
      renderCard(buildTokenPlanView(workedViewInput()))

      expect(screen.queryByRole("radio", { name: "Missions" })).toBeNull()
    })
  })
})
