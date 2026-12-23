import type { ComponentProps } from "react"
import userEvent from "@testing-library/user-event"
import type { i18n as I18n } from "i18next"
import { beforeAll, describe, expect, it, vi } from "vitest"

import { EMPTY_RUN_INPUT_VALUES } from "@/entities/legendary-event"
import { utharEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { render, screen } from "@/test/render"

import type { StepTarget } from "../../model/plan-wizard/plan-ceiling"
import { writeCounts } from "../../model/plan-wizard/plan-create"
import type { PlanWrites } from "../../model/plan-wizard/plan-create"
import { PlanSummary } from "./plan-summary"
import { planSummaryFacts } from "../../model/plan-wizard/plan-summary.model"
import type { DraftTeam } from "../../model/plan-wizard/plan-teams"
import { TargetCard } from "./target-card"
import {
  runAssumptions,
  targetBar,
} from "../../model/plan-wizard/target-step.model"
import { upgradeGroups } from "../../model/plan-wizard/upgrades-step.model"
import { PlanForecast } from "./plan-forecast"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import type { PlanSource } from "../../model/plan-wizard/use-plan-source"

const tokenProps = vi.hoisted(() => ({
  plan: null as Record<string, unknown> | null,
  forecast: null as Record<string, unknown> | null,
}))
vi.mock("@/features/legendary-event-tokens", () => ({
  TokenPlanList: (props: Record<string, unknown>) => {
    tokenProps.plan = props
    return null
  },
  RunForecastSection: (props: Record<string, unknown>) => {
    tokenProps.forecast = props
    return null
  },
}))

let i18n: I18n
beforeAll(async () => {
  i18n = await createTestI18n("en")
})

const UNLOCK: StepTarget = { step: "unlock", kind: "points", points: 10_000 }

describe("targetBar", () => {
  it("fills the synced share solid and caps the upgraded share at the target", () => {
    // 6,136 ÷ 10,000 = 61.36%; 10,450 is above the target, so the hatched part ends at 100%.
    expect(targetBar(UNLOCK, 6136, 10_450)).toEqual({
      synced: 61.36,
      upgraded: 100,
      now: null,
    })
  })

  it("has no bar for an unreachable step", () => {
    expect(
      targetBar({ step: "fiveStars", kind: "unreachable" }, 1, 2)
    ).toBeNull()
  })
})

describe("TargetCard", () => {
  it("reads the verdict, the roster shortfall and the spare with upgrades", () => {
    render(
      <TargetCard
        buttonRef={() => undefined}
        checked
        currentKind="needsUpgrades"
        focusable
        lostBattle={500}
        onKeyDown={() => undefined}
        onSelect={() => undefined}
        price={{ upgrades: 8, days: 25 }}
        rechecking={false}
        syncedCeiling={6136}
        target={UNLOCK}
        upgradedCeiling={10_450}
        verdict={{ kind: "needsUpgrades", short: 3864 }}
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    expect(screen.getByRole("radio")).toBeChecked()
    expect(screen.getByTestId("plan-wizard-verdict-detail")).toHaveTextContent(
      "3,864 short · 450 spare with every upgrade"
    )
    expect(screen.getByTestId("plan-wizard-price")).toHaveTextContent(
      "8 upgrades · about 25 days"
    )
    // 450 spare with the upgrades is less than one lost battle's 500.
    expect(screen.getByTestId("plan-wizard-tight")).toHaveTextContent("Tight")
    expect(screen.getByTestId("plan-wizard-target-bar-synced")).toHaveStyle({
      width: "61.36%",
    })
    expect(screen.getByTestId("plan-wizard-target-bar-upgraded")).toHaveStyle({
      width: "100%",
    })
  })
})

describe("TargetCard's price line", () => {
  it("holds its place while searching, then says the upgrades aren't enough", () => {
    const card = (price: ComponentProps<typeof TargetCard>["price"]) => (
      <TargetCard
        buttonRef={() => undefined}
        checked={false}
        currentKind="tooAmbitious"
        focusable
        lostBattle={500}
        onKeyDown={() => undefined}
        onSelect={() => undefined}
        price={price}
        rechecking={price === "searching"}
        syncedCeiling={6136}
        target={UNLOCK}
        upgradedCeiling={8000}
        verdict={{ kind: "tooAmbitious", short: 2000 }}
      />
    )
    const { rerender } = render(card("searching"), {
      wrapper: i18nWrapper(i18n),
    })
    expect(screen.getByTestId("plan-wizard-price-loading")).toBeInTheDocument()
    rerender(card({ upgrades: 12, days: 24 }))
    expect(
      screen.queryByTestId("plan-wizard-price-loading")
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("plan-wizard-price")).toHaveTextContent(
      "12 upgrades aren't enough"
    )
  })
})

describe("runAssumptions", () => {
  it("counts each plan run's missions of the catalog's, and the bundle with paid options on", () => {
    const regular = utharEvent.regularMissions.length
    const premium = utharEvent.premiumMissions.length
    const economy = {
      showPaidOptions: true,
      runs: [
        {
          run: 2 as const,
          ...EMPTY_RUN_INPUT_VALUES,
          regularMissions: 4,
          premiumMissions: 2,
          bundlePurchased: true,
          updatedAt: "",
        },
      ],
    }
    expect(runAssumptions(utharEvent, economy, [2, 3])).toEqual([
      { run: 2, missions: 6, of: regular + premium, bundle: true },
      { run: 3, missions: 10, of: regular + premium, bundle: false },
    ])
    expect(
      runAssumptions(utharEvent, { ...economy, showPaidOptions: false }, [2])
    ).toEqual([{ run: 2, missions: 4, of: regular, bundle: false }])
  })
})

describe("upgradeGroups", () => {
  it("groups by first run in run order, keeping the list order within a group", () => {
    expect(
      upgradeGroups([{ firstRun: 3 }, { firstRun: 2 }, { firstRun: 3 }])
    ).toEqual([
      { run: 2, indexes: [1] },
      { run: 3, indexes: [0, 2] },
    ])
  })
})

const team = (key: string, storedId: string | null = null): DraftTeam => ({
  key,
  laneId: "alpha",
  storedId,
  name: "",
  memberUnitIds: ["a", "b", "c"],
  reserveUnitId: null,
  objectiveIndexes: [],
  depthByRun: {},
  edited: storedId !== null,
})

const WRITES: PlanWrites = {
  goals: [
    {
      unitId: "calgar",
      from: undefined,
      steps: [],
      request: { unitId: "calgar", from: undefined, rankEnd: "Gold1" },
      alreadyPlanned: false,
      plannedGoalIds: [],
      plannedStepGoalIds: [],
    },
  ],
  existingGoals: [],
  lanes: [
    {
      laneId: "alpha",
      remove: ["mine"],
      update: [team("melee", "melee")],
      create: [team("new")],
    },
  ],
  runs: [],
}

describe("writeCounts", () => {
  it("counts every goal (an unlock and a rank), created and updated teams, and run inputs", () => {
    expect(writeCounts(WRITES)).toEqual({
      goals: 2,
      existingGoals: 0,
      teams: 2,
      runs: false,
    })
  })
})

/** The slice of the draft the summary reads. */
function summaryDraft(
  ceiling: number,
  verdict: "needsUpgrades" | "tooAmbitious"
) {
  return {
    chosenTarget: UNLOCK,
    target: "unlock",
    options: {
      options: [{ target: UNLOCK, verdict: { kind: verdict, short: 900 } }],
      best: "unlock",
    },
    evaluation: { ceiling, teams: [], rosters: new Map() },
    recommendations: {
      status: "done",
      recommendations: [],
      upgradedCeiling: ceiling,
    },
    settling: false,
    movedToBest: false,
    syncedCeiling: 9000,
    withoutUpgradesCeiling: 9000,
    lostBattleCost: { now: 0, upgraded: 0, plan: 0 },
    planAnyway: { active: false },
    ticked: new Set([0]),
    countedUpgrades: 1,
  } as unknown as PlanDraft
}

describe("PlanSummary", () => {
  it("follows the ticks: spare points, then the ceiling against the target", () => {
    expect(
      planSummaryFacts(summaryDraft(10_450, "needsUpgrades"))
    ).toMatchObject({ kind: "points", ceiling: 10_450, points: 10_000 })
    const { rerender } = render(
      <PlanSummary
        draft={summaryDraft(10_450, "needsUpgrades")}
        locked={false}
        mobile={false}
        onChangeTarget={() => undefined}
        writes={WRITES}
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    expect(screen.getByTestId("plan-wizard-summary-ceiling")).toHaveTextContent(
      "450 points spare · +1,450 from 1 upgrade"
    )
    expect(screen.getByTestId("plan-wizard-summary-goals")).toHaveTextContent(
      "2 goals"
    )
    expect(screen.getByTestId("plan-wizard-summary-teams")).toHaveTextContent(
      "1 new team · 1 removed"
    )
    rerender(
      <PlanSummary
        draft={summaryDraft(9100, "needsUpgrades")}
        locked={false}
        mobile={false}
        onChangeTarget={() => undefined}
        writes={{ ...WRITES, goals: [] }}
      />
    )
    expect(screen.getByTestId("plan-wizard-summary-ceiling")).toHaveTextContent(
      "900 points short · +100 from 1 upgrade"
    )
    expect(screen.getByTestId("plan-wizard-summary-goals")).toHaveTextContent(
      "0 goals"
    )
  })

  it("shows the Too ambitious warning with Change target, in both placements", async () => {
    for (const mobile of [false, true]) {
      const onChangeTarget = vi.fn()
      const { unmount } = render(
        <PlanSummary
          draft={summaryDraft(9100, "tooAmbitious")}
          locked={false}
          mobile={mobile}
          onChangeTarget={onChangeTarget}
          writes={WRITES}
        />,
        { wrapper: i18nWrapper(i18n) }
      )
      // On phones the footer button opens the summary sheet, which carries the warning.
      if (mobile)
        await userEvent.click(screen.getByTestId("plan-wizard-summary"))
      expect(
        await screen.findByTestId("plan-wizard-summary-warning")
      ).toHaveTextContent("Unlock looks out of reach")
      await userEvent.click(
        screen.getByRole("button", { name: "Change target" })
      )
      expect(onChangeTarget).toHaveBeenCalledOnce()
      // The sheet closes, so the Target step is not left under it.
      if (mobile)
        await vi.waitFor(() =>
          expect(screen.queryByTestId("plan-wizard-summary-sheet")).toBeNull()
        )
      unmount()
    }
  })
})

describe("PlanForecast", () => {
  it("remembers both sections under the wizard's own keys, reports no expand events and links leftovers to Teams", () => {
    const onOpenTeams = vi.fn()
    render(
      <PlanForecast
        draft={{ tokenView: { kind: "loading" } } as unknown as PlanDraft}
        onOpenTeams={onOpenTeams}
        source={
          {
            event: utharEvent,
            inputs: { roster: [] },
          } as unknown as Extract<PlanSource, { status: "ready" }>
        }
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    for (const props of [tokenProps.plan, tokenProps.forecast]) {
      expect(props).toMatchObject({ trackExpand: false })
      expect(props?.openPreference).toMatchObject({
        field: expect.stringContaining("planWizard"),
      })
    }
    const open = tokenProps.forecast?.onOpenTeams as (lane: string) => void
    open("beta")
    expect(onOpenTeams).toHaveBeenCalledWith("beta")
  })
})
