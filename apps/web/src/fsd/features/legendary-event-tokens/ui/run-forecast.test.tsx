import type { i18n as I18n } from "i18next"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import type { LegendaryEventRun } from "@/entities/legendary-event"
import { readPreference, storedPreference } from "@/shared/lib"

import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"

import { buildTokenPlanView } from "../lib/token-plan-view"
import type { TokenPlanView } from "../lib/token-plan-view"
import {
  UTHAR_RUN_STARTS,
  betweenRunsInput,
  workedViewInput,
} from "../lib/token-plan-view.fixtures"
import { RunForecastSection } from "./run-forecast"

const capture = vi.hoisted(() => vi.fn())
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent: capture }),
}))

let i18n: I18n
const onOpenTeams = vi.fn()

function renderForecast(
  view: TokenPlanView,
  isMobile = false,
  headlineRun: LegendaryEventRun | null = 3
) {
  return render(
    <RunForecastSection
      headlineRun={headlineRun ?? undefined}
      runInputs={(run) => <p data-testid="run-inputs-slot">{run.run}</p>}
      eventId="votanUthar"
      isMobile={isMobile}
      onOpenTeams={onOpenTeams}
      view={view}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
}

const expand = () => fireEvent.click(screen.getByTestId("run-forecast-toggle"))

describe("RunForecastSection", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(() => {
    capture.mockReset()
    onOpenTeams.mockReset()
    localStorage.clear()
  })

  it("heads the collapsed section with the chosen run's outcome", () => {
    renderForecast(buildTokenPlanView(workedViewInput()))

    expect(screen.getByTestId("run-forecast-header")).toHaveTextContent(
      "By the end of run 3: 6,136 points · Unlock 75 shards short · no tokens planned in run 3"
    )
    expect(screen.queryByTestId("run-forecast-run")).toBeNull()
  })

  it("heads with the run in progress or the next one when no run is chosen (audit W3)", () => {
    renderForecast(buildTokenPlanView(workedViewInput()), false, null)

    expect(screen.getByTestId("run-forecast-header")).toHaveTextContent(
      /^By the end of run 2: 6,136 points/
    )
  })

  it("leaves out the no-tokens note when the last run plays tokens", () => {
    const view = buildTokenPlanView(workedViewInput())
    if (view.kind !== "ready" || !view.forecast) throw new Error("not ready")
    const runs = view.forecast.runs.map((run, index, all) =>
      index === all.length - 1 ? { ...run, tokensUsed: 5 } : run
    )
    renderForecast({ ...view, forecast: { ...view.forecast, runs } })

    expect(screen.getByTestId("run-forecast-header")).toHaveTextContent(
      /^By the end of run 3: 6,136 points · Unlock 75 shards short$/
    )
  })

  it.each([
    [
      false,
      "By the end of run 3: 6,136 points · 5 stars reached · Blue star 200 shards short",
    ],
    [
      true,
      "By the end of the next run: 6,136 points · 5 stars reached · Blue star 200 shards short",
    ],
  ])(
    "leads with the step reached before the one it falls short of (audit 3 W1, unknown run %s)",
    (unknownRun, header) => {
      const view = buildTokenPlanView(workedViewInput())
      if (view.kind !== "ready" || !view.forecast) throw new Error("not ready")
      const runs = view.forecast.runs.map((run, index, all) =>
        index === all.length - 1
          ? {
              ...run,
              tokensUsed: 5,
              next: { ...run.next, step: "blueStar" } as typeof run.next,
              shardsMissing: 200,
              supply: { ...run.supply, unknownRun },
            }
          : run
      )
      renderForecast({ ...view, forecast: { ...view.forecast, runs } })

      expect(screen.getByTestId("run-forecast-header")).toHaveTextContent(
        header
      )
    }
  )

  it("says the leftover tokens as plain text where the teams can't be opened", () => {
    render(
      <RunForecastSection
        eventId="votanUthar"
        isMobile={false}
        view={buildTokenPlanView(workedViewInput())}
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    expand()
    expect(screen.getByTestId("run-forecast-leftover").tagName).toBe("P")
  })

  it("sums finished runs up in one So far row, then a block per run ahead and the leftover line linking to Alpha", () => {
    renderForecast(buildTokenPlanView(workedViewInput()))
    expand()

    const runs = screen.getAllByTestId("run-forecast-run")
    expect(runs.map((run) => run.dataset.run)).toEqual(["2", "3"])
    const soFar = screen.getByTestId("run-forecast-so-far")
    expect(soFar).toHaveTextContent(/^So far/)
    expect(soFar).toHaveTextContent("5,000")
    // Each figure is said once: its tile holds where the run ends and what the run adds.
    expect(
      within(runs[0]!).getByTestId("run-forecast-tokens")
    ).toHaveTextContent("28 free + 4 ad · 26 left over")
    expect(
      within(runs[0]!).getByTestId("run-forecast-gain-currency")
    ).toHaveTextContent("+175 currency earned · 35 left after chests")
    const figures = within(runs[0]!).getByTestId("run-forecast-summary")
    expect(figures).toHaveTextContent("6,136+1,136points")
    expect(figures).toHaveTextContent("+1chests")
    expect(within(runs[0]!).getByTestId("run-forecast-step")).toHaveTextContent(
      "Next: Unlock · 125 shards short"
    )
    expect(runs[0]?.textContent.match(/6,136/g)).toHaveLength(1)
    expect(
      within(runs[1]!).getByTestId("run-forecast-tokens")
    ).toHaveTextContent("68 left over")
    fireEvent.click(
      screen.getByRole("button", {
        name: "94 tokens with nothing to play: add a team or raise a depth to use them",
      })
    )
    expect(onOpenTeams).toHaveBeenCalledWith("alpha")
    // Each run still to play shows its own inputs in its block; the finished run has none.
    expect(
      screen.getAllByTestId("run-inputs-slot").map((slot) => slot.textContent)
    ).toEqual(["2", "3"])
    expect(figures).toHaveTextContent("6of 32 tokens planned")
    expect(capture).toHaveBeenCalledWith({
      type: "legendary_event_run_forecast_expanded",
      eventId: "votanUthar",
    })
  })

  it("shows one So far row and run 3 Next for Uthar between runs", () => {
    renderForecast(buildTokenPlanView(betweenRunsInput(UTHAR_RUN_STARTS)))
    expect(screen.getByTestId("run-forecast-header")).toHaveTextContent(
      /^By the end of run 3:/
    )
    expand()

    const runs = screen.getAllByTestId("run-forecast-run")
    expect(runs.map((run) => run.dataset.run)).toEqual(["3"])
    expect(screen.getAllByTestId("run-forecast-so-far")).toHaveLength(1)
    expect(
      screen.getAllByTestId("run-forecast-state").map((s) => s.textContent)
    ).toEqual(["Next"])
  })

  it("heads an unknown run with the next run and shows one Next block without a run number", () => {
    renderForecast(buildTokenPlanView(betweenRunsInput([])))

    const header = screen.getByTestId("run-forecast-header")
    expect(header).toHaveTextContent(/^By the end of the next run: /)
    expand()

    const runs = screen.getAllByTestId("run-forecast-run")
    expect(runs).toHaveLength(1)
    expect(runs[0]).toHaveTextContent(/^Next run/)
    expect(screen.getByTestId("run-forecast-tokens")).toHaveTextContent(
      "61 free + 7 ad"
    )
    expect(
      screen.getByTestId("legendary-event-run-forecast").textContent
    ).not.toMatch(/\b[Rr]un \d/)
  })

  it("shows the Oh So Close hint when a run ends within 75 shards", () => {
    const base = workedViewInput()
    renderForecast(
      buildTokenPlanView({
        ...base,
        // Run 2 opens chest 11 (+25): it ends with 340 shards, 60 short of Unlock.
        progress: { ...(base.progress as object), currentShards: 315 } as never,
      })
    )
    expand()

    expect(
      screen.getAllByTestId("run-forecast-oh-so-close")[0]
    ).toHaveTextContent("Oh So Close: 60 shards for 6,500 blackstone")
  })

  it("counts the chests and shards past Two blue stars", () => {
    const base = workedViewInput()
    renderForecast(
      buildTokenPlanView({
        ...base,
        // Run 2 opens chest 11: 1,300 shards, Two blue stars. Run 3 opens chests 12 and 13.
        progress: {
          ...(base.progress as object),
          currentShards: 1275,
        } as never,
      })
    )

    expect(screen.getByTestId("run-forecast-header")).toHaveTextContent(
      "By the end of run 3: 6,136 points · every reward step reached · 2 chests past Two blue stars (+50 shards)"
    )
    expand()
    const steps = screen.getAllByTestId("run-forecast-step")
    // Reached exactly at the end of run 2: nothing past it yet.
    expect(steps[0]).toHaveTextContent(
      /Two blue starsEvery reward step reached$/
    )
    expect(steps[1]).toHaveTextContent(
      "Every reward step reached · 2 chests past Two blue stars (+50 shards)"
    )
  })

  it("shows one run at a time on mobile, the run in progress first", () => {
    renderForecast(buildTokenPlanView(workedViewInput()), true)
    expand()

    const shown = () =>
      screen.getAllByTestId("run-forecast-run").map((run) => run.dataset.run)
    expect(shown()).toEqual(["2"])
    fireEvent.click(screen.getByRole("radio", { name: "Run 3" }))
    expect(shown()).toEqual(["3"])
  })

  it("draws the event's own currency where the page has its icon", () => {
    const view = buildTokenPlanView(workedViewInput())
    const { container } = render(
      <RunForecastSection
        currencyIcon="/icons/oath.png"
        eventId="votanUthar"
        isMobile={false}
        onOpenTeams={onOpenTeams}
        view={view}
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    expand()
    expect(
      container.querySelectorAll('img[src="/icons/oath.png"]')
    ).toHaveLength(2)
  })

  it("is hidden without the event's reward ladder", () => {
    const base = workedViewInput()
    renderForecast(
      buildTokenPlanView({
        ...base,
        event: { ...base.event, rewards: undefined },
      })
    )

    expect(screen.queryByTestId("legendary-event-run-forecast")).toBeNull()
  })

  it("shows a skeleton while loading", () => {
    renderForecast({ kind: "loading" })

    expect(
      screen.getByTestId("legendary-event-run-forecast-loading")
    ).toBeInTheDocument()
  })
})

describe("RunForecastSection on another page", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(() => {
    capture.mockReset()
    localStorage.clear()
  })

  it("keeps its own open state and reports no expand events", () => {
    render(
      <RunForecastSection
        eventId="votanUthar"
        isMobile={false}
        onOpenTeams={onOpenTeams}
        openPreference={storedPreference(
          "legendaryEvents",
          "planWizardRunForecastOpen"
        )}
        trackExpand={false}
        view={buildTokenPlanView(workedViewInput())}
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    fireEvent.click(screen.getByTestId("run-forecast-toggle"))
    expect(screen.getAllByTestId("run-forecast-run").length).toBeGreaterThan(0)
    expect(capture).not.toHaveBeenCalled()
    expect(
      readPreference(
        storedPreference("legendaryEvents", "planWizardRunForecastOpen")
      )
    ).toBe(true)
    expect(
      readPreference(storedPreference("legendaryEvents", "runForecastOpen"))
    ).toBeUndefined()
  })
})
