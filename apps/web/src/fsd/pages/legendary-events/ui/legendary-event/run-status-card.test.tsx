import type { i18n as I18n } from "i18next"
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import type {
  LegendaryEventPlan,
  LegendaryEventRewards,
  LegendaryEventRosterUnit,
  LegendaryEventRunInputs,
  LegendaryEventRunResolution,
} from "@/entities/legendary-event"
import { setTestAuth } from "@/test/auth"
import { lysanderEvent, utharEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"

import {
  buildRewardOutlookViewModel,
  buildRunStatusViewModel,
} from "../../model/legendary-event/legendary-event-page.view-model"
import type {
  RewardOutlookViewModel,
  RunInputsViewModel,
  RunStatusViewModel,
} from "../../model/legendary-event/legendary-event-page.view-model"
import { RewardOutlook } from "./reward-outlook"
import { RunStatusCard } from "./run-status-card"

vi.mock("@/shared/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api")>()),
  apiClient: (await import("@/test/fake-api-client")).fakeApiClient(() => ({
    eventId: "votanUthar",
    revision: 1,
    catalogVersion: "1",
    notes: null,
    showPaidOptions: false,
    teams: [],
    runs: [],
    annotations: [],
  })),
}))

const NOW = Date.parse("2026-09-02T12:00:00Z")
const lifecycle = {
  state: "active" as const,
  runStartMs: Date.parse("2026-08-30T00:00:00Z"),
  runEndMs: Date.parse("2026-09-06T00:00:00Z"),
}
const retry = () => {}
// The lre-progress chunk was observed at sync time, 10 minutes before NOW.
const OBSERVED = NOW - 10 * 60_000

type BuildInput = Parameters<typeof buildRunStatusViewModel>[0]
const build = (
  progress: BuildInput["progress"],
  rewards: BuildInput["rewards"],
  progressObservedAtMs: number | null = OBSERVED,
  unit?: BuildInput["unit"]
) =>
  buildRunStatusViewModel({
    progress,
    rewards,
    unit,
    progressObservedAtMs,
    nowMs: NOW,
  })

// The spec's populated example: Lysander, run 1, 3 of 12 tokens with the next in 5,400 s.
const lysanderProgress = {
  id: "astarLysander",
  alpha: null,
  beta: null,
  gamma: null,
  currentPoints: 3410,
  currentCurrency: 120,
  currentShards: 125,
  currentClaimedChestIndex: 4,
  currentEventRun: 1,
  currentEventTokens: {
    current: 3,
    max: 12,
    nextTokenInSeconds: 5400,
    regenDelayInSeconds: 7200,
  },
  hasUsedAdForExtraTokenToday: false,
  extraCurrencyPerPayout: null,
}
const ladder = {
  pointsMilestones: [
    { milestone: 13, cumulativePoints: 3000, engramPayout: 55 },
    { milestone: 14, cumulativePoints: 3500, engramPayout: 60 },
  ],
  chestsMilestones: [],
  progression: {
    unlock: 400,
    fourStars: 120,
    fiveStars: 180,
    blueStar: 200,
    mythic: 250,
    twoBlueStars: 150,
  },
  shardsPerChest: 25,
}

// The spec's worked example: Uthar in run 2 with 5,000 points, 120 currency, 10 chests and 250
// shards; run 3 plans 10 missions and the bundle.
const utharProgress = {
  ...lysanderProgress,
  id: "votanUthar",
  currentPoints: 5000,
  currentCurrency: 120,
  currentClaimedChestIndex: 10,
  currentShards: 250,
  currentEventRun: 2,
}
/** Uthar active in run 2 (the worked example), and between runs on 2026-10-16 (runs 1 and 2 over). */
const UTHAR_RUN_2: LegendaryEventRunResolution = {
  kind: "known",
  endedRuns: 1,
  currentRun: 2,
  nextRun: 3,
  nextStartMs: null,
}
const UTHAR_BETWEEN_RUNS: LegendaryEventRunResolution = {
  kind: "known",
  endedRuns: 2,
  currentRun: null,
  nextRun: 3,
  nextStartMs: null,
}
/** The worked examples' event unit is not in the synced roster (the goal starts at Unlock). */
const OUTLOOK_DEFAULTS: {
  unit: LegendaryEventRosterUnit | undefined | "loading"
  resolution: LegendaryEventRunResolution
} = { unit: undefined, resolution: UTHAR_RUN_2 }
const runInputs = (
  run: 1 | 2 | 3,
  regularMissions: number,
  bundlePurchased = false
): LegendaryEventRunInputs => ({
  run,
  regularMissions,
  premiumMissions: 0,
  bundlePurchased,
  closeShards: 0,
  completedRegularMissions: [],
  completedPremiumMissions: [],
  updatedAt: "2026-10-10T00:00:00Z",
})
/** Every run stored with no missions planned (a run with no inputs plans its free missions). */
const NO_MISSIONS = [runInputs(1, 0), runInputs(2, 0), runInputs(3, 0)]
const utharPlan: LegendaryEventPlan = {
  eventId: "votanUthar",
  revision: 3,
  catalogVersion: "1",
  notes: null,
  showPaidOptions: true,
  teams: [],
  runs: [runInputs(1, 10), runInputs(2, 6), runInputs(3, 10, true)],
  annotations: [],
}
const outlookFor = (
  progress: unknown,
  plan: LegendaryEventPlan | undefined = utharPlan,
  overrides: Partial<
    typeof OUTLOOK_DEFAULTS & { rewards: LegendaryEventRewards }
  > = {}
) =>
  buildRewardOutlookViewModel({
    ...OUTLOOK_DEFAULTS,
    rewards: utharEvent.rewards,
    ...overrides,
    progress: progress as never,
    plan: { isPending: false, data: plan },
    planEnabled: true,
  })
const signedOut: RunInputsViewModel = {
  enabled: false,
  runs: {
    kind: "known",
    endedRuns: 0,
    currentRun: null,
    nextRun: 1,
    nextStartMs: null,
  },
}

let i18n: I18n

function renderCard(
  runStatus: RunStatusViewModel,
  outlook: RewardOutlookViewModel = { kind: "unavailable" },
  runInputsView: RunInputsViewModel = signedOut
) {
  return render(
    <RunStatusCard
      event={utharEvent}
      isMobile={false}
      lifecycle={lifecycle}
      nowMs={NOW}
      outlook={outlook}
      runInputs={runInputsView}
      runStatus={runStatus}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
}

describe("RunStatusCard", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(() => {
    setTestAuth({ authenticated: true })
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  it("renders the populated example", () => {
    const view = build(
      { status: "ready", data: lysanderProgress, retry },
      ladder,
      NOW
    )
    renderCard(view)

    expect(screen.getByTestId("run-status-run")).toHaveTextContent(
      "Event 1 of 3"
    )
    // Observed now, so the full 5,400 s remain.
    expect(screen.getByTestId("run-status-tokens")).toHaveTextContent(
      "3/12 tokens, next in 1 hr 30 min"
    )
    expect(screen.getByTestId("run-status-points")).toHaveTextContent(
      "3,410 points"
    )
    expect(screen.getByTestId("run-status-currency")).toHaveTextContent(
      "120 currency in hand"
    )
    // currentClaimedChestIndex is the API's 1-based count of chests opened.
    expect(screen.getByTestId("run-status-chests")).toHaveTextContent(
      "4 chests claimed"
    )
    expect(screen.getByTestId("run-status-shards")).toHaveTextContent(
      "125 shards"
    )
    // 3,500 - 3,410 = 90 points to milestone 14, which pays 60 currency.
    expect(screen.getByTestId("run-status-milestone")).toHaveTextContent(
      "Milestone 14 · 90 points to go · +60 currency"
    )
  })

  it("counts the next token down from the sync, and reads it as ready once due", () => {
    const progress = {
      status: "ready" as const,
      data: lysanderProgress as never,
      retry,
    }
    const rewards = ladder as never

    // Observed exactly at sync time: the full 1 hr 30 min remain.
    const fresh = render(
      <RunStatusCard
        event={utharEvent}
        isMobile={false}
        lifecycle={lifecycle}
        nowMs={NOW}
        outlook={{ kind: "unavailable" }}
        runInputs={signedOut}
        runStatus={build(progress, rewards, NOW)}
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    expect(screen.getByTestId("run-status-tokens")).toHaveTextContent(
      "3/12 tokens, next in 1 hr 30 min"
    )
    fresh.unmount()

    // Observed two hours ago: the 1 hr 30 min timer has run out.
    renderCard(build(progress, rewards, NOW - 2 * 3_600_000))
    expect(screen.getByTestId("run-status-tokens")).toHaveTextContent(
      "3/12 tokens, next token ready"
    )
  })

  it("never shows a negative chest count for the API's 'omitted' sentinel", () => {
    renderCard(
      build(
        {
          status: "ready",
          data: { ...lysanderProgress, currentClaimedChestIndex: -1 },
          retry,
        },
        ladder
      )
    )
    expect(screen.getByTestId("run-status-chests")).toHaveTextContent(
      "0 chests claimed"
    )
  })

  it("caps the claimed chests by the shards an unowned unit holds", () => {
    // Farsight report: index 5 with 100 shards and Farsight not in the roster is four chests.
    renderCard(
      build(
        {
          status: "ready",
          data: {
            ...lysanderProgress,
            currentClaimedChestIndex: 5,
            currentShards: 100,
          },
          retry,
        },
        ladder,
        OBSERVED,
        undefined
      )
    )
    expect(screen.getByTestId("run-status-chests")).toHaveTextContent(
      "4 chests claimed"
    )
  })

  it("caps the claimed chests of an owned unit by its spent and held shards", () => {
    // REQ-350: red 4 stars (520 shards spent) with 105 held is 25 chests, not 37.
    renderCard(
      build(
        {
          status: "ready",
          data: {
            ...lysanderProgress,
            currentClaimedChestIndex: 37,
            currentShards: 105,
          },
          retry,
        },
        ladder,
        OBSERVED,
        {
          progressionIndex: "Legendary:RedFourStars",
        } as LegendaryEventRosterUnit
      )
    )
    expect(screen.getByTestId("run-status-chests")).toHaveTextContent(
      "25 chests claimed"
    )
  })

  it("keeps the synced chest count while the roster is unknown", () => {
    renderCard(
      build(
        {
          status: "ready",
          data: {
            ...lysanderProgress,
            currentClaimedChestIndex: 5,
            currentShards: 100,
          },
          retry,
        },
        ladder,
        OBSERVED,
        "error"
      )
    )
    expect(screen.getByTestId("run-status-chests")).toHaveTextContent(
      "5 chests claimed"
    )
  })

  it("shows a dash for the milestone without the reward ladder", () => {
    const view = build(
      { status: "ready", data: lysanderProgress, retry },
      undefined
    )
    renderCard(view)

    expect(screen.getByTestId("run-status-milestone")).toHaveTextContent(
      "No milestones left"
    )
  })

  it("omits the run when the sync has none and the regen line when tokens are full", () => {
    const view = build(
      {
        status: "ready",
        data: {
          ...lysanderProgress,
          currentEventRun: null,
          currentEventTokens: {
            ...lysanderProgress.currentEventTokens,
            current: 12,
          },
        },
        retry,
      },
      ladder
    )
    renderCard(view)

    expect(screen.queryByTestId("run-status-run")).toBeNull()
    expect(screen.getByTestId("run-status-tokens")).toHaveTextContent(
      /^12\/12 tokens$/
    )
  })

  it("shows the no-entry body for an event not in the chunk", () => {
    const view = build({ status: "ready", data: undefined, retry }, ladder)
    renderCard(view)

    expect(screen.getByTestId("run-status-no-entry")).toHaveTextContent(
      "No synced progress for this event yet."
    )
    expect(screen.queryByTestId("run-status-values")).toBeNull()
  })

  it("shows synced data unavailable in place of the values when player data fails", () => {
    renderCard(build({ status: "error", retry }, ladder))

    expect(screen.getByTestId("run-status-unavailable")).toHaveTextContent(
      "Synced data unavailable"
    )
    expect(screen.queryByTestId("run-status-values")).toBeNull()
  })

  it("shows no sync time and no sync button", () => {
    renderCard({ kind: "noEntry" })

    // The app shell's Sync shows when the data last synced (feedback Dec 9).
    expect(screen.queryByText(/Synced|Not synced yet/)).toBeNull()
    // The only button is the About estimates info beside the heading.
    expect(
      within(screen.getByTestId("legendary-event-run-status"))
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual(["About estimates"])
  })

  it("reads each event's own points ladder for the milestone line", () => {
    // Uthar's ladder here pays its next milestone at 3,600 instead of Lysander's 3,500.
    const utharRewards = {
      ...utharEvent.rewards,
      pointsMilestones: utharEvent.rewards.pointsMilestones.map((milestone) =>
        milestone.cumulativePoints === 3500
          ? { ...milestone, cumulativePoints: 3600, engramPayout: 70 }
          : milestone
      ),
    }
    const progress = {
      status: "ready" as const,
      data: lysanderProgress as never,
      retry,
    }

    const lysander = renderCard(build(progress, lysanderEvent.rewards))
    expect(screen.getByTestId("run-status-milestone")).toHaveTextContent(
      "Milestone 9 · 90 points to go · +65 currency"
    )
    lysander.unmount()

    renderCard(build(progress, utharRewards))
    expect(screen.getByTestId("run-status-milestone")).toHaveTextContent(
      "Milestone 9 · 190 points to go · +70 currency"
    )
  })

  describe("Reward outlook", () => {
    const synced = (fields: Record<string, unknown> = {}) => ({
      ...utharProgress,
      ...fields,
    })
    const renderOutlook = (outlook: RewardOutlookViewModel) =>
      renderCard({ kind: "noEntry" }, outlook)

    // Run 3's missions and bundle count once run 3 is the run the Now / End of run table forecasts:
    // between runs 2 and 3 (row 15, Lysander: 14,250 with run 3 missions vs the wizard's 14,500).
    const betweenRuns = { resolution: UTHAR_BETWEEN_RUNS }

    it("shows the Uthar worked example in one line per figure", () => {
      renderOutlook(outlookFor(synced(), utharPlan, betweenRuns))

      expect(screen.getByTestId("reward-outlook-next")).toHaveTextContent(
        "250 / 400 shards to Unlock"
      )
      expect(screen.getByTestId("reward-outlook-chests")).toHaveTextContent(
        "6 left · 1,850"
      )
      expect(screen.getByTestId("reward-outlook-points")).toHaveTextContent(
        "5,000 to reach 10,000 · about 6.7 battles per lane"
      )
      expect(screen.queryByTestId("reward-outlook-no-entry")).toBeNull()
    })

    it("counts an unowned unit's chests from its shards (Farsight report)", () => {
      // Index 5 with 100 shards: four chests opened (chests 1–4 cost 360); unlock at 400 shards
      // takes 12 more, chests 5–16 costing 3,350 − 360 = 2,990.
      renderOutlook(
        outlookFor(
          synced({
            currentPoints: 2013,
            currentCurrency: 115,
            currentClaimedChestIndex: 5,
            currentShards: 100,
          })
        )
      )

      expect(screen.getByTestId("reward-outlook-next")).toHaveTextContent(
        "100 / 400 shards to Unlock"
      )
      expect(screen.getByTestId("reward-outlook-chests")).toHaveTextContent(
        "12 left · 2,990"
      )
      fireEvent.click(screen.getByText("How this is worked out"))
      expect(
        screen.getByTestId("reward-outlook-explain-lines")
      ).toHaveTextContent("4 chests claimed, 100 shards")
    })

    it("aims an owned Uthar at its next step between runs (4 stars at 120)", () => {
      renderOutlook(
        outlookFor(
          synced({
            currentPoints: 13_139,
            currentCurrency: 60,
            currentClaimedChestIndex: 17,
            currentShards: 25,
            currentEventRun: null,
          }),
          { ...utharPlan, runs: NO_MISSIONS },
          {
            unit: {
              unitId: "votanUthar",
              rank: "Diamond3",
              progressionIndex: "Legendary:RedThreeStars",
            } as LegendaryEventRosterUnit,
            resolution: UTHAR_BETWEEN_RUNS,
          }
        )
      )

      expect(screen.getByTestId("reward-outlook-next")).toHaveTextContent(
        "25 / 120 shards to 4 stars"
      )
      expect(screen.getByTestId("reward-outlook-chests")).toHaveTextContent(
        "4 left · 1,540"
      )
      expect(screen.getByTestId("reward-outlook-points")).toHaveTextContent(
        "1,611 to reach 14,750 · about 9.8 battles per lane"
      )
    })

    it("keeps an unowned Fabius Bile before run 1 at Unlock", () => {
      // Fabius Bile (lres-lostabile.json) shares Uthar's points milestones, progression and chests
      // 1–16; no synced entry, run 1 next, no inputs.
      renderOutlook(
        outlookFor(
          undefined,
          { ...utharPlan, eventId: "lostaBile", runs: NO_MISSIONS },
          {
            resolution: {
              kind: "known",
              endedRuns: 0,
              currentRun: null,
              nextRun: 1,
              nextStartMs: Date.parse("2026-11-08T00:00:00Z"),
            },
          }
        )
      )

      expect(screen.getByTestId("reward-outlook-next")).toHaveTextContent(
        "0 / 400 shards to Unlock"
      )
      expect(screen.getByTestId("reward-outlook-chests")).toHaveTextContent(
        "16 left · 3,350"
      )
      expect(screen.getByTestId("reward-outlook-points")).toHaveTextContent(
        "13,000 to reach 13,000"
      )
    })

    it("waits for the roster before projecting the goal", () => {
      expect(outlookFor(synced(), utharPlan, { unit: "loading" })).toEqual({
        kind: "loading",
      })
    })

    it("counts only the forecast run's missions: run 3's wait for run 3", () => {
      // Run 2 in progress: the target is for the end of run 2, so run 3's 250 currency of missions
      // and its 300 bundle can't pay for chests yet (chests 11–16 cost 1,850; 120 in hand).
      renderOutlook(outlookFor(synced()))

      expect(screen.getByTestId("reward-outlook-points")).toHaveTextContent(
        "to reach"
      )
      const outlook = outlookFor(synced())
      const between = outlookFor(synced(), utharPlan, betweenRuns)
      if (outlook.kind !== "ready" || between.kind !== "ready") {
        throw new Error("outlook not ready")
      }
      expect(outlook.projection.futureRuns).toEqual([])
      expect(outlook.projection.currency?.fromPoints).toBe(
        (between.projection.currency?.fromPoints ?? 0) + 550
      )
      expect(
        outlook.projection.points?.state === "milestone" &&
          between.projection.points?.state === "milestone" &&
          outlook.projection.points.cumulativePoints >
            between.projection.points.cumulativePoints
      ).toBe(true)
    })

    it("explains the base, the future run currency, the bonus and started runs", () => {
      renderOutlook(outlookFor(synced(), utharPlan, betweenRuns))
      const explain = screen.getByTestId("reward-outlook-explain")
      fireEvent.click(within(explain).getByText("How this is worked out"))

      const lines = within(explain)
        .getAllByRole("listitem")
        .map((line) => line.textContent)
      expect(lines).toEqual([
        "From your last sync: 120 currency in hand, 10 chests claimed, 250 shards, 5,000 points",
        "250 currency from run 3 missions",
        "300 currency from the run 3 bundle",
        "No payout bonus on points milestones",
        expect.stringMatching(
          /the current run.s are already in your synced currency/
        ),
      ])
    })

    it("says every step is reached", () => {
      renderOutlook(outlookFor(synced({ currentShards: 1300 })))
      expect(screen.getByTestId("reward-outlook-complete")).toHaveTextContent(
        "Every reward step reached"
      )
      expect(screen.queryByTestId("reward-outlook-chests")).toBeNull()
      expect(screen.queryByTestId("reward-outlook-points")).toBeNull()
      // 10 of Uthar's 54 chests are claimed.
      expect(
        screen.getByTestId("reward-outlook-ladder-left")
      ).toHaveTextContent(
        "44 chests left in this event · up to 1,100 more shards"
      )
    })

    it("names the step in the heading and drops its shards line when compact", () => {
      render(<RewardOutlook compact outlook={outlookFor(synced())} />, {
        wrapper: i18nWrapper(i18n),
      })
      const heading = screen.getByRole("heading", { name: /^To reach / })
      expect(
        within(heading).getByTestId("run-status-step-icon")
      ).toHaveAttribute("data-progression", "Legendary:RedThreeStars")
      expect(screen.queryByTestId("reward-outlook-next")).toBeNull()
      expect(screen.getByTestId("reward-outlook-chests")).toHaveTextContent(
        "6 left · 1,850"
      )
    })

    it("shows nothing compact once every step is reached", () => {
      render(
        <RewardOutlook
          compact
          outlook={outlookFor(synced({ currentShards: 1300 }))}
        />,
        { wrapper: i18nWrapper(i18n) }
      )
      expect(screen.queryByTestId("reward-outlook")).toBeNull()
    })

    it("says a goal beyond the chest ladder is not reachable", () => {
      renderOutlook(
        outlookFor(
          synced({ currentClaimedChestIndex: 17, currentShards: 25 }),
          undefined,
          {
            rewards: {
              ...utharEvent.rewards,
              chestsMilestones: utharEvent.rewards.chestsMilestones.slice(
                0,
                20
              ),
            },
            unit: {
              unitId: "votanUthar",
              rank: "Diamond3",
              progressionIndex: "Legendary:RedThreeStars",
            } as LegendaryEventRosterUnit,
          }
        )
      )
      expect(
        screen.getByTestId("reward-outlook-beyond-chests")
      ).toHaveTextContent(
        "Not reachable this event (needs 21 chests, the event has 20)"
      )
      expect(screen.queryByTestId("reward-outlook-points")).toBeNull()
    })

    it("says when the currency already covers the chests", () => {
      renderOutlook(outlookFor(synced({ currentCurrency: 2000 })))
      expect(screen.getByTestId("reward-outlook-affordable")).toHaveTextContent(
        "Enough currency in hand for these chests"
      )
    })

    it("says when only later runs' currency covers the chests", () => {
      const outlook = outlookFor(synced(), utharPlan, betweenRuns)
      if (outlook.kind !== "ready") throw new Error("outlook not ready")
      const currency = outlook.projection.currency!
      renderOutlook(
        outlookFor(
          synced({
            currentCurrency:
              outlook.projection.base.currency +
              currency.fromPoints +
              currency.futureMissions +
              currency.futureBundles -
              190,
          }),
          utharPlan,
          betweenRuns
        )
      )
      expect(
        screen.getByTestId("reward-outlook-covered-later")
      ).toHaveTextContent(
        "190 currency short · the missions and bundles you plan for later runs cover it"
      )
      expect(screen.queryByTestId("reward-outlook-affordable")).toBeNull()
    })

    it("says when points alone cannot cover the chests", () => {
      renderOutlook(
        outlookFor(synced({ currentPoints: 26_900, currentCurrency: 0 }), {
          ...utharPlan,
          runs: NO_MISSIONS,
        })
      )
      expect(
        screen.getByTestId("reward-outlook-beyond-points")
      ).toHaveTextContent("1,135 currency short after every points milestone")
    })

    it("computes from zero with a note without a synced entry", () => {
      renderCard(
        { kind: "noEntry" },
        outlookFor(undefined, { ...utharPlan, runs: [runInputs(1, 10)] })
      )
      expect(screen.getByTestId("run-status-no-entry")).toBeInTheDocument()
      expect(screen.getByTestId("reward-outlook-no-entry")).toHaveTextContent(
        "No synced progress yet"
      )
      expect(screen.getByTestId("reward-outlook-next")).toHaveTextContent(
        "0 / 400 shards to Unlock"
      )
      expect(screen.getByTestId("reward-outlook-chests")).toHaveTextContent(
        "16 left · 3,350"
      )
    })

    it("shows a skeleton while the synced entry or the plan loads", () => {
      expect(
        buildRewardOutlookViewModel({
          ...OUTLOOK_DEFAULTS,
          rewards: utharEvent.rewards,
          progress: synced() as never,
          plan: { isPending: true, data: undefined },
          planEnabled: true,
        })
      ).toEqual({ kind: "loading" })
      renderOutlook(
        buildRewardOutlookViewModel({
          ...OUTLOOK_DEFAULTS,
          rewards: utharEvent.rewards,
          progress: "loading",
          plan: { isPending: false, data: utharPlan },
          planEnabled: true,
        })
      )
      expect(screen.getByTestId("reward-outlook-loading")).toBeInTheDocument()
    })

    it("plans every run's free missions when signed out", () => {
      const outlook = buildRewardOutlookViewModel({
        ...OUTLOOK_DEFAULTS,
        rewards: utharEvent.rewards,
        resolution: UTHAR_BETWEEN_RUNS,
        progress: synced(),
        plan: { isPending: true, data: undefined },
        planEnabled: false,
      })
      expect(outlook).toMatchObject({
        kind: "ready",
        projection: { futureRuns: [{ run: 3, missionCurrency: 250 }] },
      })
    })

    it("hides the outlook when the catalog ladder or the synced data is unavailable", () => {
      expect(
        buildRewardOutlookViewModel({
          ...OUTLOOK_DEFAULTS,
          rewards: undefined,
          progress: synced() as never,
          plan: { isPending: false, data: utharPlan },
          planEnabled: true,
        })
      ).toEqual({ kind: "unavailable" })
      renderCard(
        build({ status: "error", retry }, utharEvent.rewards),
        outlookFor("error")
      )
      expect(screen.getByTestId("run-status-unavailable")).toBeInTheDocument()
      expect(screen.queryByTestId("reward-outlook")).toBeNull()
    })
  })

  it("carries the Inputs button for signed-in users only", () => {
    const { unmount } = renderCard({ kind: "noEntry" })
    expect(screen.queryByTestId("legendary-event-run-inputs")).toBeNull()
    unmount()

    renderCard(
      { kind: "noEntry" },
      { kind: "unavailable" },
      {
        enabled: true,
        runs: {
          kind: "known",
          endedRuns: 1,
          currentRun: 2,
          nextRun: 3,
          nextStartMs: null,
        },
      }
    )
    expect(screen.getByTestId("legendary-event-run-inputs")).toHaveTextContent(
      "Inputs"
    )
  })
})
