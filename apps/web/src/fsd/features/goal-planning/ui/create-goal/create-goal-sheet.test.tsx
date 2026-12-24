import type { ReactElement, ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { levelRules } from "@/test/fixtures/level-rules"
import type { RenderOptions } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { fireEvent, render as baseRender, screen, within } from "@/test/render"
import { setTestAuth } from "@/test/auth"
import {
  globalValuesFixture,
  progressionRulesFixture,
} from "@workspace/game-catalog/testing"
import { seedGameCatalog, seedPlayerData } from "@/test/seed"
import { lastRank } from "@workspace/game-domain"

// The acquisition-source picker's Onslaught group renders a react-router `<Link>` to the progress
// page, so every render needs a router in scope.
function MemoryRouterWrapper({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}
function render(ui: ReactElement, options: RenderOptions = {}) {
  return baseRender(ui, { ...options, wrapper: MemoryRouterWrapper })
}

vi.mock("@/shared/tour", () => ({
  useTourPageSteps: () => undefined,
}))

// The saved Onslaught progress the Ascension card's Onslaught group reads; reset in beforeEach.
const savedOnslaughtProgress = {
  imperial: { sector: "Stone", tier: 1, isSet: true },
  xenos: { sector: "Stone", tier: 1, isSet: true },
  chaos: { sector: "Stone", tier: 1, isSet: true },
  revision: 1,
}
let onslaughtProgressFixture: unknown = savedOnslaughtProgress
vi.mock("@/entities/player-data-override", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/player-data-override")>()),
  buildEffectiveCampaignEventProgress: () => new Map(),
  campaignEventTrackKey: (groupId: string, type: string) =>
    `${groupId}:${type}`,
  onslaughtProgressQueries: {
    current: () => ({
      queryKey: ["player-data-overrides", "onslaught"],
      queryFn: () => Promise.resolve(onslaughtProgressFixture),
    }),
  },
  getOnslaughtProgress: () =>
    Promise.resolve({
      imperial: { sector: "Stone", tier: 1, isSet: true },
      xenos: { sector: "Stone", tier: 1, isSet: true },
      chaos: { sector: "Stone", tier: 1, isSet: true },
      revision: 1,
    }),
  progressForAlliance: (
    progress: Record<string, { isSet?: boolean } | undefined>,
    alliance: string
  ) => {
    const value = progress[alliance.toLowerCase()]
    return value?.isSet ? value : undefined
  },
  onslaughtReward: () => ({ min: 2, max: 3, mythic: false }),
}))
vi.mock("@/entities/player-data-override/api/battle-progress.queries", () => ({
  battleProgressQueries: {
    current: () => ({
      queryKey: ["player-data-overrides", "battle-progress"],
      queryFn: () => Promise.resolve({ battles: [], revision: 1 }),
    }),
  },
}))
vi.mock(
  "@/entities/player-data-override/api/campaign-event-progress.queries",
  () => ({
    campaignEventProgressQueries: {
      current: () => ({
        queryKey: ["player-data-overrides", "campaign-events"],
        queryFn: () => Promise.resolve({ progress: [], revision: 1 }),
      }),
    },
  })
)

vi.mock("@/entities/planning-setting", async () => ({
  ...(await import("@/test/fixtures/plan-raid-settings")).planRaidSettingsMock,
  xpBookRarityOptions: [
    "Common",
    "Uncommon",
    "Rare",
    "Epic",
    "Legendary",
    "Mythic",
  ],
  normalizeXpBookRarity: (rarity: string | null | undefined) =>
    rarity &&
    ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic"].includes(
      rarity
    )
      ? rarity
      : "Legendary",
  usePlanningSettings: () => ({
    settings: { dailyEnergy: 288, xpBookRarity: "Legendary", revision: 1 },
    save: vi.fn(),
  }),
}))

const characters = new Map([
  [
    "hero1",
    {
      id: "hero1",
      name: "Hero One",
      faction: "Ultramarines",
      // Backs the Unlock card's "X out of Y shards required to unlock at R" — R is this.
      initialRarity: "Common",
      // guaranteed: true (dropRate 1) against B1's energyCost: 10 below gives a clean 10-energy-
      // per-shard figure for the shard-location selector's energy math. ASE28 is a mythic-shard
      // node (isMythic: true) — present in the catalog data purely to back the "Unlock never
      // offers a mythic location, Ascension offers it only once its range needs mythic shards"
      // tests below; it must never appear on the Unlock card regardless of range.
      shardLocations: [
        { battleId: "B1", guaranteed: true },
        { battleId: "ASE28", guaranteed: true, isMythic: true },
      ],
      rankUpUpgrades: [
        { rank: "Stone1", upgradeIds: ["h1", "c1"] },
        { rank: "Stone2", upgradeIds: ["h2"] },
        // Backs the Mythic-material picker tests: only a range past Stone3 needs it.
        { rank: "Stone3", upgradeIds: ["upgHpM004"] },
      ],
    },
  ],
])

// Venerable Battle Mark as the Guild shop sells it (add-mythic-material-shop-sources).
const mythicMaterialShop = {
  id: "guild",
  displayLocation: "",
  refreshWithAdWatch: false,
  allowedRefreshesPerDay: 0,
  slots: [
    {
      variants: [
        {
          reward: { type: "upgHpM004", qty: 1 },
          cost: { currency: "guildCredits", amount: 900 },
          maxPurchasesPerDay: 2,
          days: ["TUE"],
        },
      ],
    },
  ],
}

// A shop-only unit (like Kharn/Ragnar): no campaign shard-farm nodes, sold as shards in a shop.
characters.set("hero2", {
  id: "hero2",
  name: "Hero Two",
  faction: "Ultramarines",
  initialRarity: "Common",
  shardLocations: [],
  rankUpUpgrades: [],
})

const shopOnlyShop = {
  id: "war",
  displayLocation: "",
  refreshWithAdWatch: false,
  allowedRefreshesPerDay: 0,
  slots: [
    {
      variants: [
        {
          reward: { type: "shards_hero2", qty: 5 },
          unitId: "hero2",
          cost: { currency: "warCoin", amount: 100 },
          maxPurchasesPerDay: 1,
          days: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
        },
      ],
    },
  ],
}

const upgrades = [
  {
    id: "h1",
    label: "Health Base",
    rarity: "Common",
    stat: "Health",
    craftable: false,
    recipe: [],
    // Farmable at a guaranteed-drop node so the estimate preview (plan §16 phase 4) has something to
    // compute for the default Stone1 -> Stone2 range selectCharacter() lands on.
    farmLocations: [
      {
        battleId: "B1",
        guaranteed: true,
        effectiveRate: null,
        numerator: null,
        denominator: null,
      },
    ],
  },
  {
    id: "h2",
    label: "Health Two",
    rarity: "Common",
    stat: "Health",
    craftable: false,
    recipe: [],
    farmLocations: [],
  },
  {
    id: "upgHpM004",
    label: "Venerable Battle Mark",
    rarity: "Mythic",
    stat: "Health",
    craftable: false,
    recipe: [],
    farmLocations: [],
  },
  {
    id: "c1",
    label: "Crafted Attack",
    rarity: "Rare",
    stat: "Damage",
    craftable: true,
    recipe: [{ material: "h1", count: 2 }],
    farmLocations: [],
  },
]

const equipmentItems = new Map([
  [
    "I_Crit_C001",
    {
      id: "I_Crit_C001",
      name: "Common Blade",
      rarity: "Common",
      isRelic: false,
      levels: [{ stats: {} }, { stats: {} }],
    },
  ],
  [
    "I_Crit_M001",
    {
      id: "I_Crit_M001",
      name: "Mythic Edge",
      rarity: "Mythic",
      isRelic: false,
      levels: [{ stats: {} }, { stats: {} }],
    },
  ],
  [
    "I_Block_C002",
    {
      id: "I_Block_C002",
      name: "Refractor Field",
      rarity: "Legendary",
      isRelic: true,
      levels: [{ stats: {} }, { stats: {} }, { stats: {} }],
    },
  ],
])

const battles = [
  {
    // A resolvable campaign/type combo (storyline group "campaign1", per
    // @workspace/game-catalog's campaignDescriptor) so the shard-location field's full-name
    // rendering has something real to resolve, rather than falling back to the raw battle id.
    id: "B1",
    campaignGroupId: "campaign1",
    type: "Standard",
    challenge: false,
    nodeNumber: 1,
    battleIndex: 0,
    energyCost: 10,
    dailyAttempts: 10,
  },
  {
    id: "ASE28",
    campaignGroupId: "CGM",
    type: "Extremis",
    challenge: false,
    nodeNumber: 28,
    battleIndex: 27,
    energyCost: 15,
    dailyAttempts: 10,
  },
]

const mows = new Map([
  [
    "mow1",
    {
      id: "mow1",
      name: "Stormbird",
      unitKind: "Vehicle",
      faction: "Ultramarines",
      alliance: "Imperial",
      primaryAbility: { name: "Smash", recipes: [["h1"]] },
      secondaryAbility: { name: "Crush", recipes: [] },
    },
  ],
])

// The catalog the sheet reads, written through the real game-catalog storage.
function seedCatalog() {
  return seedGameCatalog({
    "global-values": [globalValuesFixture],
    "progression-rules": [progressionRulesFixture],
    characters: [...characters.values()],
    mows: [...mows.values()],
    upgrades,
    "campaign-battles": battles,
    "campaign-definitions": [],
    // Common:None -> Common:OneStar (the default range a locked character's Ascension card lands
    // on) costs 20 regular shards — backs the Ascension card's own energy-for-remaining-shards line.
    // Crossing into Mythic:TwoBlueStars costs mythic shards — backs the "Ascension only offers the
    // mythic shard-location group once its range actually needs mythic shards" test below.
    // "TwoBlueStars" (unlike "OneBlueStar") has no Legendary-tier counterpart in
    // progressionOrder, so its star label is unambiguous in the progression-end picker.
    "ascension-costs": [
      {
        progression: "Common:OneStar",
        shards: 20,
        mythicShards: 0,
        orbs: 0,
        orbRarity: null,
      },
      {
        progression: "Mythic:TwoBlueStars",
        shards: 0,
        mythicShards: 8,
        orbs: 0,
        orbRarity: null,
      },
    ],
    // Y in the Unlock card's "X out of Y shards required to unlock at R" — 30 total for Common.
    "unlock-shard-costs": [{ rarity: "Common", shards: 30 }],
    "mow-upgrade-costs": [],
    "character-ability-costs": [],
    // One row: an empty rewards dataset now reads as "catalog still loading" (daily-raids-today spec).
    "onslaught-rewards": [
      {
        id: "Stone-1",
        sector: "Stone",
        tier: 1,
        regular: new Array(5).fill({ min: 1, max: 1 }),
        mythic: { min: 1, max: 1 },
      },
    ],
    equipment: [...equipmentItems.values()],
    // No shop currently offers any unit's shards by default — the acquisition-source picker's
    // Shops group stays hidden unless a test seeds `shops`.
    shops: [],
  })
}

// The player's saved data, written through the real player-data storage. A character record
// applies to both catalog characters (the old per-id mock answered every id alike); `undefined`
// leaves the roster empty, i.e. the character is locked.
const heroIds = ["hero1", "hero2"]
function seedCharacter(record: object | undefined) {
  return seedPlayerData({
    characters: record ? heroIds.map((unitId) => ({ unitId, ...record })) : [],
  })
}
function seedMow(record: object | undefined) {
  return seedPlayerData({ mows: record ? [{ unitId: "mow1", ...record }] : [] })
}
function seedInventoryShard(record: object) {
  return seedPlayerData({
    "inventory-shards": heroIds.map((unitId) => ({
      mythicAmount: 0,
      ...record,
      unitId,
    })),
  })
}
function seedInventoryXpBooks(xpBooks: unknown[]) {
  return seedPlayerData({ inventory: { xpBooks } })
}

const createCombinedGoals = vi.fn()
const listProjects = vi.fn()
const createProject = vi.fn()
const listGoals = vi.fn(() => Promise.resolve({ goals: [] }))
// The account's goals the slot pre-check and the Ascension prerequisite read — empty by default.
let inFlightGoalsById = new Map<string, unknown>()

vi.mock("@/entities/goal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/goal")>()),
  createCombinedGoals: (...args: unknown[]) => createCombinedGoals(...args),
  useGoalsById: () => ({ goalsById: inFlightGoalsById, loading: false }),
  // The account's Active goals in global order, which the new goal's duration estimate folds in
  // behind — empty by default (the per-goal engine itself is covered by per-project-estimate.test.ts).
  useGlobalGoalPlan: () => ({
    inFlight: [],
    active: [],
    entries: [],
    goals: [],
    orderRevision: 0,
    loading: false,
    isError: false,
    retry: vi.fn(),
  }),
  // Backs useGoalTypeConflicts' active/paused-goal lookup — empty by default (no test here asserts
  // on the same-kind-goal-exists disable message, that's covered by use-goal-type-conflicts.test.ts).
  goalQueries: {
    lists: () => ["goals", "list"],
    list: (archived: boolean) => ({
      queryKey: ["goals", "list", { archived }],
      queryFn: () => listGoals(),
    }),
    // Stubbed defensively: no test here reads a goal detail.
    detail: (goalId: string) => ({
      queryKey: ["goals", "detail", goalId],
      queryFn: () => Promise.reject(new Error("not stubbed")),
    }),
  },
}))

vi.mock("@/entities/project", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/project")>()),
  listProjects: (...args: unknown[]) => listProjects(...args),
  createProject: (...args: unknown[]) => createProject(...args),
  // The estimate's own read; the form reads the list through `projectQueries` below.
  useProjects: () => ({ projects: [], loading: false }),
  projectQueries: {
    all: () => ["projects"],
    list: () => ({
      queryKey: ["projects", "list"],
      queryFn: () => listProjects(),
    }),
  },
}))

vi.mock("@/shared/player-data-status", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/player-data-status")>()),
  usePlayerDataStatus: () => ({ syncNow: vi.fn() }),
}))

import { CreateGoalSheet } from "./create-goal-sheet"

// The dialog preselects the first character of the unit list (Hero One is the only one here), so
// "selecting" it means waiting for that preselection rather than opening the picker.
async function selectCharacter() {
  await vi.waitFor(() => {
    expect(
      screen.getByRole("combobox", { name: "Select a unit" })
    ).toHaveTextContent("Hero One")
    // Its saved data has loaded too (the unit card hides while loading).
    expect(screen.getByTestId("create-goal-unit-info")).toBeInTheDocument()
  })
}

async function selectMow() {
  fireEvent.click(
    screen.getByRole("combobox", {
      name: "Select a unit",
    })
  )
  fireEvent.click(await screen.findByText("Stormbird"))
}

/** Types `level` into the ability stepper labelled `label`. */
function setLevel(label: string, level: number) {
  fireEvent.change(screen.getByRole("spinbutton", { name: label }), {
    target: { value: String(level) },
  })
}

/** Selects the ladder step named `name` in the ladder `testId`. */
function pickStep(testId: string, name: string) {
  fireEvent.click(
    within(screen.getByTestId(testId)).getByRole("radio", {
      name: new RegExp(`^${name}(,|$)`),
    })
  )
}

describe("CreateGoalSheet", () => {
  beforeEach(async () => {
    setTestAuth({ authenticated: true })
    await seedCatalog()
    onslaughtProgressFixture = savedOnslaughtProgress
    createCombinedGoals.mockReset()
    listProjects.mockReset()
    listProjects.mockResolvedValue({ projects: [] })
    createProject.mockReset()
    listGoals.mockReset()
    listGoals.mockResolvedValue({ goals: [] })
    inFlightGoalsById = new Map()

    // Owned, nothing applied yet — numerically identical missingUpgrades/estimate math to an
    // undefined playerCharacter, but not locked, so most tests exercise the plain (no
    // auto-suggestion) composer path. Locked-character tests override this per test.
    await seedCharacter({
      rank: "Stone1",
      progressionIndex: "Common:None",
      appliedUpgradeSlots: [],
      // High enough that no test's Rank/Ability target implies a level the character hasn't already
      // reached, so no level-requirement note renders (it isn't a goal or a suggestion either way).
      // Tests specifically covering the requirement note override this per test.
      xpLevel: 59,
    })
    await seedMow(undefined)
    await seedPlayerData({
      // Every fixture node is unlocked (goal farming only considers unlocked campaign nodes).
      "campaign-progress": [
        {
          tacticusCampaignId: "campaign1",
          type: "Standard",
          highestCompletedBattleIndex: 99,
        },
        {
          tacticusCampaignId: "CGM",
          type: "Extremis",
          highestCompletedBattleIndex: 99,
        },
      ],
      "campaign-events-progress": [],
    })
  })

  it("opens as a centered dialog at or above 768px with a scrolling body and a fixed footer", () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    const shell = screen.getByTestId("create-goal-sheet")
    expect(shell).toHaveAttribute("data-slot", "dialog-content")
    expect(
      shell.querySelector('[data-slot="responsive-dialog-body"]')
    ).toHaveClass("overflow-y-auto")
    expect(shell).toHaveClass("h-[min(56rem,calc(100vh-2rem))]")
    expect(
      shell.querySelector('[data-slot="responsive-dialog-footer"]')
    ).toContainElement(screen.getByTestId("create-goal-submit"))
  })

  it("points to Collection's select mode for goals on many units, closing itself", () => {
    const onOpenChange = vi.fn()
    render(<CreateGoalSheet open onOpenChange={onOpenChange} />)

    const link = screen.getByRole("link", { name: "Select them in Collection" })
    expect(link).toHaveAttribute("href", "/my-game/collection")
    expect(screen.getByTestId("create-goal-many-units")).toHaveTextContent(
      "Goals for many units?"
    )
    fireEvent.click(link)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("carries its own tour button, since the page header's sits behind the modal", () => {
    render(
      <CreateGoalSheet
        headerAction={<button type="button">Tour this page</button>}
        onOpenChange={vi.fn()}
        open
      />
    )

    expect(
      within(screen.getByTestId("create-goal-sheet")).getByRole("button", {
        name: "Tour this page",
      })
    ).toBeInTheDocument()
  })

  it("opens as the bottom sheet below 768px", () => {
    const matchMedia = vi.mocked(window.matchMedia)
    const original = matchMedia.getMockImplementation()
    matchMedia.mockImplementation(
      (query: string) =>
        // The mock returns a plain object, so copying its fields keeps everything.
        Object.assign({}, original?.(query), { matches: true }) as never
    )
    try {
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

      expect(screen.getByTestId("create-goal-sheet")).toHaveAttribute(
        "data-slot",
        "sheet-content"
      )
    } finally {
      if (original) matchMedia.mockImplementation(original)
    }
  })

  it("creates a Rank goal for the selected character and closes on success", async () => {
    createCombinedGoals.mockResolvedValue({
      goals: [{ goalId: "goal-1", projectIds: [] }],
    })
    const onOpenChange = vi.fn()
    render(<CreateGoalSheet open onOpenChange={onOpenChange} />)

    await selectCharacter()
    // Wait for useGoalPrefill's getPlayerCharacter() to resolve (owned, per the beforeEach seed) —
    // before it resolves, isLocked reads its pre-resolution default (locked), which would also
    // include an auto-suggested Unlock in the submission this test isn't testing for.
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Rank")
      ).not.toBeDisabled()
    })
    // No goal type is preselected — turn Rank on explicitly.
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-review").querySelectorAll("li")
      ).toHaveLength(1)
    })
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(request).toMatchObject({
      entityType: "Character",
      entityId: "hero1",
      projects: null,
    })
    expect(request.goals).toHaveLength(1)
    expect(request.goals[0]).toMatchObject({
      goalType: "Rank",
      dependsOnIndex: [],
    })
    expect(request.goals[0].config.rank).toMatchObject({ start: 0, end: 1 })

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("returns a persisted sheet to idle when reopening after a successful creation", async () => {
    createCombinedGoals.mockResolvedValue({
      goals: [{ goalId: "goal-1", projectIds: [] }],
    })
    const onOpenChange = vi.fn()
    const { rerender } = render(
      <CreateGoalSheet open onOpenChange={onOpenChange} />
    )

    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Rank")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
    await vi.waitFor(() => {
      expect(screen.getByTestId("create-goal-submit")).toBeEnabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false)
    })

    // AppShell keeps CreateGoalSheet mounted while its controlled `open` prop changes.
    rerender(<CreateGoalSheet open={false} onOpenChange={onOpenChange} />)
    rerender(<CreateGoalSheet open onOpenChange={onOpenChange} />)

    // A finished goal's form is cleared (only project/type context is remembered) and the first
    // character is preselected again.
    expect(
      screen
        .getByTestId("create-goal-submit")
        .querySelector('[data-slot="spinner"]')
    ).toBeNull()
    await selectCharacter()
    await vi.waitFor(() => {
      expect(screen.getByTestId("create-goal-submit")).toBeEnabled()
    })
  })

  it("shows a Rank target's required level, XP gap, and books/gold cost on the goal, and creates no Level goal", async () => {
    createCombinedGoals.mockResolvedValue({
      goals: [{ goalId: "goal-1", projectIds: [] }],
    })
    await seedCharacter({
      rank: "Stone1",
      progressionIndex: "Common:None",
      appliedUpgradeSlots: [],
      xpLevel: 1,
      xp: 0,
    })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Rank")
      ).not.toBeDisabled()
    })
    // Level goals no longer exist as a goal type.
    expect(
      screen.queryByTestId("create-goal-type-toggle-Level")
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))

    // Stone1 -> Stone2 implies level 3 — the requirement renders on the Rank card itself. (The XP
    // figures are covered by use-level-requirement-preview.test.ts.)
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-level-requirement")
      ).toHaveTextContent("Requires level 3 (currently 1)")
    })
    expect(screen.getByTestId("create-goal-level-cost")).toHaveTextContent(
      /≈ \d+ \w+ XP Books?/
    )
    expect(
      screen.queryByTestId("create-goal-include-level")
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(
      request.goals.map((goal: { goalType: string }) => goal.goalType)
    ).toEqual(["Rank"])
    expect(request.goals[0].dependsOnIndex).toEqual([])
  })

  it("keeps the requirement note but hides the books cost once owned XP books fully cover the gap", async () => {
    await seedCharacter({
      rank: "Stone1",
      progressionIndex: "Common:None",
      appliedUpgradeSlots: [],
      xpLevel: 1,
      xp: 0,
    })
    // Level 3 needs 60 total XP; a single owned Legendary book (12,500 XP) covers it.
    await seedInventoryXpBooks([{ xpBookId: "xpLegendary", amount: 1 }])
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Rank")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))

    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-level-requirement")
      ).toBeInTheDocument()
    })
    expect(
      screen.queryByTestId("create-goal-level-cost")
    ).not.toBeInTheDocument()
  })

  it("keeps the sheet open and resets the form when 'create another' is checked", async () => {
    createCombinedGoals.mockResolvedValue({
      goals: [{ goalId: "goal-1", projectIds: [] }],
    })
    const onOpenChange = vi.fn()
    render(<CreateGoalSheet open onOpenChange={onOpenChange} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Create another goal" })
    )
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    // Wait for the actual reset (not just the createCombinedGoals call) — the mocked call
    // registers synchronously, before its resolved promise lets handleSubmit's resetForm() run.
    await vi.waitFor(() => {
      expect(
        screen
          .getByTestId("create-goal-submit")
          .querySelector('[data-slot="spinner"]')
      ).toBeNull()
    })
    // The reset re-applies the same preselect rule: the first character, not an empty picker.
    await selectCharacter()
    expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    expect(
      screen
        .getByTestId("create-goal-submit")
        .querySelector('[data-slot="spinner"]')
    ).toBeNull()
  })

  it("shows the ApiError message when creation fails", async () => {
    createCombinedGoals.mockRejectedValue(new Error("boom"))
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(screen.getByTestId("create-goal-error")).toHaveTextContent(
        "Couldn't create the goal. Please try again."
      )
    })
  })

  it("no longer shows a combined duration estimate inside the Resources needed card", async () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))

    await vi.waitFor(() => {
      expect(screen.getByTestId("create-goal-preview")).toBeInTheDocument()
    })
    expect(screen.queryByTestId("create-goal-estimate")).not.toBeInTheDocument()
  })

  it('shows a per-project estimated duration in "What will be created" once the required material is farmable', async () => {
    listProjects.mockResolvedValue({
      projects: [
        {
          projectId: "proj-1",
          name: "My Goals",
          isDefault: true,
          status: "Active",
        },
      ],
    })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-project-estimate-proj-1")
      ).toHaveTextContent(/≈ \d+ days/)
    })
  })

  it("estimates against the default project when no project is checked", async () => {
    listProjects.mockResolvedValue({
      projects: [
        {
          projectId: "proj-1",
          name: "My Goals",
          isDefault: true,
        },
      ],
    })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))

    // No project checkbox clicked — the estimate still resolves, against the default project.
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-project-estimate-proj-1")
      ).toHaveTextContent(/≈ \d+ days/)
    })
  })

  it("renders sections in order: status, goal types, prerequisite suggestions, projects, then config cards, then the review", async () => {
    // A locked character (getPlayerCharacter unresolved) is what puts a prerequisite-suggestion
    // checkbox and a config card and the review on screen simultaneously (see the auto-suggests
    // test below) — reused here purely to compare their DOM positions.
    await seedCharacter(undefined)
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))

    const rankCard = await screen.findByTestId("create-goal-type-card-Rank")
    const unlockSuggestion = await screen.findByTestId(
      "create-goal-include-unlock"
    )
    const projectLabel = screen.getByText("Projects")
    const review = await screen.findByTestId("create-goal-review")

    // Node.DOCUMENT_POSITION_FOLLOWING set on the bitmask means the argument comes after `this` in
    // the document.
    const follows = (first: Element, second: Element) =>
      first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
    // The status is shown first (CSS order; it sits in the side column), the review last.
    expect(
      screen.getByTestId("create-goal-unit-info").parentElement
    ).toHaveClass("order-1")
    const types = screen.getByTestId("create-goal-type-toggle-Rank")
    expect(follows(types, unlockSuggestion)).toBeTruthy()
    expect(follows(unlockSuggestion, projectLabel)).toBeTruthy()
    expect(follows(projectLabel, rankCard)).toBeTruthy()
    expect(follows(rankCard, review)).toBeTruthy()
  })

  it("offers Unlock for a shop-only character, with the Shops group and its offers preselected and no Campaigns group", async () => {
    await seedGameCatalog({ shops: [shopOnlyShop] })
    createCombinedGoals.mockResolvedValue({
      goals: [{ goalId: "goal-1", projectIds: [] }],
    })
    await seedCharacter(undefined) // locked, so Unlock is offered
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
    await selectCharacter()

    fireEvent.click(screen.getByRole("combobox", { name: "Select a unit" }))
    fireEvent.click(await screen.findByText("Hero Two"))

    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Unlock")
      ).not.toBeDisabled()
    })
    expect(
      screen.queryByText(
        "Unlock is unavailable because no shard locations are known for this character."
      )
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))

    expect(
      await screen.findByTestId("create-goal-acquisition-group-shops")
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId("create-goal-acquisition-group-campaigns")
    ).not.toBeInTheDocument()

    // No campaign node drops the shards, so the shop offer starts checked (UserJot REQ-291).
    expect(
      screen.getByTestId("create-goal-shop-offer-checkbox-war:shards_hero2")
    ).toBeChecked()
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const unlockSpec = createCombinedGoals.mock.calls[0]?.[0].goals.find(
      (goal: { goalType: string }) => goal.goalType === "Unlock"
    )
    expect(unlockSpec.config.acquisitionSources).toContainEqual({
      kind: "Shop",
      ids: ["war:shards_hero2"],
    })
  })

  it("disables Unlock for a character with neither campaign nodes nor shop offers", async () => {
    await seedCharacter(undefined)
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
    await selectCharacter()

    fireEvent.click(screen.getByRole("combobox", { name: "Select a unit" }))
    fireEvent.click(await screen.findByText("Hero Two"))

    expect(
      await screen.findByText(
        "Unlock is unavailable because no shard locations are known for this character."
      )
    ).toBeInTheDocument()
    expect(screen.getByTestId("create-goal-type-toggle-Unlock")).toBeDisabled()
  })

  it("shows the character's shard farm locations with an energy-per-shard figure on the Unlock card, defaulting farmingLocationIds to the lowest-energy node", async () => {
    createCombinedGoals.mockResolvedValue({
      goals: [{ goalId: "goal-1", projectIds: [] }],
    })
    await seedCharacter(undefined) // locked, so Unlock is offered
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Unlock")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))

    const location = await screen.findByTestId("create-goal-shard-location-B1")
    // Full campaign battle name (resolved from the "campaign1"/Standard descriptor + node number),
    // not the raw battle id.
    expect(location).toHaveTextContent("Indomitus")
    expect(location).toHaveTextContent("Indomitus 1")
    expect(location).not.toHaveTextContent("Standard")
    // B1's energyCost (10) / guaranteed dropRate (1) = 10 energy per shard.
    expect(location).toHaveTextContent("≈10 energy per shard")
    // B1 is the character's only regular shard location, so it's selected by default without any
    // click — the user is never required to pick a location before an estimate is available.
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-shard-location-checkbox-B1")
      ).toBeChecked()
    })

    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    const unlockSpec = request.goals.find(
      (goal: { goalType: string }) => goal.goalType === "Unlock"
    )
    expect(unlockSpec.config.acquisitionSources).toEqual([
      { kind: "Campaign", ids: ["B1"] },
    ])
  })

  it('shows "{{owned}} / {{total}} shards" + "{{remaining}} remaining" and an energy/days line on the Unlock card by default, with no mythic shard row', async () => {
    await seedCharacter(undefined) // locked, so Unlock is offered
    await seedInventoryShard({ amount: 12 }) // X = 12 owned shards
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Unlock")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))

    const requirement = await screen.findByTestId(
      "create-goal-unlock-requirement"
    )
    expect(requirement).toHaveTextContent("12 / 30 shards")
    expect(requirement).toHaveTextContent("18 remaining")
    expect(requirement).not.toHaveTextContent("mythic")

    // The character's only regular shard location (B1) is selected by default, so the energy/days
    // figure is already shown without the user picking anything first.
    await vi.waitFor(() => {
      expect(requirement).toHaveTextContent(/≈[\d,]+ energy/)
    })
    expect(requirement).toHaveTextContent(/≈\d+ days/)
    expect(requirement).not.toHaveTextContent(
      "Select a shard location to estimate energy and time"
    )

    // Unchecking it back down to zero falls back to the "pick a location" prompt, rather than the
    // default being fought back on (a real "no restriction" state, distinct from the initial default).
    fireEvent.click(
      screen.getByTestId("create-goal-shard-location-checkbox-B1")
    )
    await vi.waitFor(() => {
      expect(requirement).toHaveTextContent(
        "Select a shard location to estimate energy and time"
      )
    })
    expect(requirement).not.toHaveTextContent(/≈[\d,]+ energy/)
  })

  async function openAscensionOnslaughtGroup() {
    await seedCharacter(undefined) // locked, so Ascension (and its Onslaught group) is offered
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Ascension")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Ascension"))
    return screen.findByTestId("create-goal-acquisition-yield-onslaught")
  }

  it("shows the Onslaught yield, not the set-progress prompt, once progress is saved (UserJot: Onslaught progress doesn't pull through)", async () => {
    const note = await openAscensionOnslaughtGroup()
    await vi.waitFor(() =>
      expect(note).toHaveTextContent(/≈[\d.]+ shards\/day/)
    )
    expect(note).not.toHaveTextContent(
      "Set your Onslaught progress to see its yield."
    )
  })

  it("prompts to set Onslaught progress when the API reports the alliance as unset", async () => {
    const unset = { sector: "Stone", tier: 1, isSet: false }
    onslaughtProgressFixture = {
      imperial: unset,
      xenos: unset,
      chaos: unset,
      revision: 0,
    }
    const note = await openAscensionOnslaughtGroup()
    await vi.waitFor(() =>
      expect(note).toHaveTextContent(
        "Set your Onslaught progress to see its yield."
      )
    )
  })

  it("follows Edit Onslaught progress to the progress page, closing the sheet without losing the in-progress goal (align-acquisition-source-yield-estimates)", async () => {
    await seedCharacter(undefined) // locked, so Ascension (and its Onslaught group) is offered
    const onOpenChange = vi.fn()
    const { rerender } = render(
      <CreateGoalSheet open onOpenChange={onOpenChange} />
    )

    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Ascension")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Ascension"))
    pickStep("create-goal-ascension-end", "Common 1★")
    await screen.findByTestId("create-goal-shard-location-B1")

    // Following the link closes the sheet (via onNavigateAway) — it must not reset the form.
    fireEvent.click(
      screen.getByRole("link", {
        name: "Edit Onslaught progress",
      })
    )
    expect(onOpenChange).toHaveBeenCalledWith(false)

    // AppShell keeps the sheet mounted while `open` toggles — reopening shows the same goal.
    rerender(<CreateGoalSheet open={false} onOpenChange={onOpenChange} />)
    rerender(<CreateGoalSheet open onOpenChange={onOpenChange} />)

    // The Ascension goal and its advanced target survived the close: the shard-location selector
    // only renders while Ascension is enabled AND its range needs regular shards (past the default
    // Common:None) — a reset form would show neither.
    await screen.findByTestId("create-goal-shard-location-B1")
  })

  it("shows the shard-location selector on the Ascension card too, but only once when Unlock is also enabled", async () => {
    await seedCharacter(undefined) // locked, so both Unlock and Ascension are offered
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Ascension")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Ascension"))

    // The default Common:None -> Common:None range needs no shards at all, so the selector
    // correctly stays hidden until the target actually crosses a step that costs regular shards —
    // advance to Common:OneStar (20 regular shards per the ascension-costs fixture above).
    pickStep("create-goal-ascension-end", "Common 1★")

    // Ascension alone: the shared selector shows on its card.
    await screen.findByTestId("create-goal-shard-location-B1")
    expect(screen.getAllByTestId("create-goal-shard-location-B1")).toHaveLength(
      1
    )

    // Enabling Unlock alongside it moves the (shared, single) selector to Unlock's card — never
    // duplicated across both at once.
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))
    await vi.waitFor(() => {
      expect(
        screen.getAllByTestId("create-goal-shard-location-B1")
      ).toHaveLength(1)
    })
  })

  it("never offers a mythic shard location on the Unlock card, even though the character has one in its catalog data", async () => {
    await seedCharacter(undefined) // locked, so Unlock is offered
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Unlock")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))

    await screen.findByTestId("create-goal-shard-locations-regular")
    expect(
      screen.queryByTestId("create-goal-shard-locations-mythic")
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("create-goal-shard-location-ASE28")
    ).not.toBeInTheDocument()
  })

  it("offers the mythic shard-location group on the Ascension card once the target range needs mythic shards", async () => {
    await seedCharacter(undefined) // locked, so Ascension is offered
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Ascension")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Ascension"))

    // Default Common:None -> Common:None range needs nothing yet — no mythic group.
    expect(
      screen.queryByTestId("create-goal-shard-locations-mythic")
    ).not.toBeInTheDocument()

    // Advance all the way to Mythic:TwoBlueStars (8 mythic shards per the fixture above) — now the
    // mythic group appears, listing ASE28 (never B1, which is regular-only).
    pickStep("create-goal-ascension-end", "Mythic 2★")

    await screen.findByTestId("create-goal-shard-location-ASE28")
    expect(
      within(
        screen.getByTestId("create-goal-shard-locations-mythic")
      ).queryByTestId("create-goal-shard-location-B1")
    ).not.toBeInTheDocument()
  })

  it("keeps Ascension-only mythic sources selectable once Unlock is also enabled (tacticus-planner-apps#103)", async () => {
    await seedCharacter(undefined) // locked, so both Unlock and Ascension are offered
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Ascension")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Ascension"))

    // Advance to a range needing mythic shards before Unlock is enabled — same fixture/target as
    // "offers the mythic shard-location group..." above.
    pickStep("create-goal-ascension-end", "Mythic 2★")
    await screen.findByTestId("create-goal-shard-location-ASE28")

    // Enabling Unlock alongside it moves the shared Campaigns group's regular-only sources to
    // Unlock's card, but the mythic-only node — which Unlock's card never offers — must stay
    // selectable somewhere, not disappear entirely.
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))
    const mythicBlock = await screen.findByTestId(
      "create-goal-ascension-only-mythic-sources"
    )
    const mythicCheckbox = within(mythicBlock).getByTestId(
      "create-goal-shard-location-checkbox-ASE28"
    )
    expect(mythicCheckbox).toBeInTheDocument()
    const wasChecked = mythicCheckbox.getAttribute("aria-checked") === "true"

    fireEvent.click(mythicCheckbox)
    await vi.waitFor(() => {
      expect(mythicCheckbox.getAttribute("aria-checked")).toBe(
        wasChecked ? "false" : "true"
      )
    })
  })

  it("shows a checkpoint-chain preview and explanation that updates with the selected farming strategy", async () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))

    // Defaults to "Total upgrades" (use-create-goal-form.ts's initial state).
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-farming-strategy-preview")
      ).toHaveTextContent(
        "One goal for the whole range — progress shows only once it's fully complete (1 checkpoint)."
      )
    })

    // Milestones needs a range spanning at least 2 milestone tiers — the default Stone1 -> Stone2
    // range is too short, so widen the target first.
    pickStep("create-goal-rank-end", "Silver I")

    fireEvent.click(screen.getByTestId("create-goal-farming-strategy"))
    fireEvent.click(
      within(await screen.findByRole("listbox")).getByText("Milestones")
    )

    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-farming-strategy-preview")
      ).toHaveTextContent(
        /A checkpoint at each major rank tier — a balanced default \(\d+ checkpoints\)\./
      )
    })
  })

  describe("Mythic materials (add-mythic-material-shop-sources)", () => {
    async function rankGoalTo(rank: string) {
      await seedGameCatalog({ shops: [mythicMaterialShop] })
      createCombinedGoals.mockResolvedValue({
        goals: [{ goalId: "goal-1", projectIds: [] }],
      })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()
      await vi.waitFor(() => {
        expect(
          screen.getByTestId("create-goal-type-toggle-Rank")
        ).not.toBeDisabled()
      })
      fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
      expect(
        screen.queryByTestId("goal-mythic-material-sources")
      ).not.toBeInTheDocument()
      pickStep("create-goal-rank-end", rank)
    }

    async function submittedRankConfig() {
      fireEvent.click(screen.getByTestId("create-goal-submit"))
      await vi.waitFor(() => {
        expect(createCombinedGoals).toHaveBeenCalledTimes(1)
      })
      return createCombinedGoals.mock.calls[0]?.[0].goals[0].config
    }

    it("appears once the range needs one, checked by default, and an untouched form saves no selection", async () => {
      await rankGoalTo("Iron I")

      expect(
        await screen.findByTestId(
          "create-goal-shop-offer-checkbox-guild:upgHpM004"
        )
      ).toBeChecked()

      const config = await submittedRankConfig()
      expect(config).not.toHaveProperty("acquisitionSources")
    })

    it("saves an explicit empty selection when every offer is unchecked", async () => {
      await rankGoalTo("Iron I")

      fireEvent.click(
        await screen.findByTestId(
          "create-goal-shop-offer-checkbox-guild:upgHpM004"
        )
      )

      const config = await submittedRankConfig()
      expect(config.acquisitionSources).toEqual([{ kind: "Shop", ids: [] }])
    })
  })

  it("formats additional rank targets as the target rank plus applied slots", async () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))

    fireEvent.click(screen.getByTestId("create-goal-rank-additional-target"))
    let listbox = await screen.findByRole("listbox")
    expect(
      within(listbox).getByRole("option", {
        name: "None",
      })
    ).toBeInTheDocument()
    for (const count of [1, 2, 3, 4, 5]) {
      expect(
        within(listbox).getByRole("option", {
          name: new RegExp(String.raw`Stone II\s*\(${count}\/6\)`),
        })
      ).toBeInTheDocument()
    }
    expect(within(listbox).getAllByRole("option")).toHaveLength(6)
    // Each partial target names the XP level it needs: Stone II's 5th slot needs level 4.
    expect(
      within(listbox).getByRole("option", {
        name: /Stone II\s*\(5\/6\)\s*· Level 4/,
      })
    ).toBeInTheDocument()

    fireEvent.click(
      within(listbox).getByRole("option", {
        name: "None",
      })
    )
    pickStep("create-goal-rank-end", "Adamantine I")

    fireEvent.click(screen.getByTestId("create-goal-rank-additional-target"))
    listbox = await screen.findByRole("listbox")
    expect(
      within(listbox).getByRole("option", {
        name: /Adamantine I\s*\(5\/6\)/,
      })
    ).toBeInTheDocument()

    fireEvent.click(
      within(listbox).getByRole("option", {
        name: "None",
      })
    )
    pickStep("create-goal-rank-end", "Adamantine III")

    fireEvent.click(screen.getByTestId("create-goal-rank-additional-target"))
    listbox = await screen.findByRole("listbox")
    expect(within(listbox).getAllByRole("option")).toHaveLength(1)
    expect(
      within(listbox).getByRole("option", {
        name: "None",
      })
    ).toBeInTheDocument()
  })

  it("omits startPaused from the request body when the control is untouched", async () => {
    // The default path's body must stay identical to what it was before the flag existed — the API's
    // own default is what produces the Active goal.
    createCombinedGoals.mockResolvedValue({ goals: [] })
    await seedCharacter(undefined) // locked, so Unlock is offered
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(request).not.toHaveProperty("startPaused")
  })

  it("sends startPaused: true when the control is turned on", async () => {
    createCombinedGoals.mockResolvedValue({ goals: [] })
    await seedCharacter(undefined) // locked, so Unlock is offered
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))
    fireEvent.click(screen.getByTestId("create-goal-start-paused-checkbox"))
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(request).toMatchObject({ startPaused: true })
  })

  it("carries startPaused once for a whole combined submission, prerequisites included", async () => {
    // A locked character auto-suggests an Unlock prerequisite alongside the requested Rank goal. The
    // flag is request-wide, so one field covers the whole chain rather than appearing per spec.
    createCombinedGoals.mockResolvedValue({ goals: [] })
    await seedCharacter(undefined) // locked, so Unlock is auto-suggested
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Rank")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
    fireEvent.click(screen.getByTestId("create-goal-start-paused-checkbox"))
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-review").querySelectorAll("li").length
      ).toBeGreaterThan(1)
    })
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(request.goals.length).toBeGreaterThan(1)
    expect(request.startPaused).toBe(true)
    // Request-wide, never per spec.
    for (const goal of request.goals) {
      expect(goal).not.toHaveProperty("startPaused")
    }
  })

  it("puts the Create paused checkbox in the footer beside 'Create another', with no helper paragraph", async () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()

    const footer = screen
      .getByTestId("create-goal-sheet")
      .querySelector('[data-slot="responsive-dialog-footer"]') as HTMLElement
    const paused = screen.getByTestId("create-goal-start-paused-checkbox")
    expect(footer).toContainElement(paused)
    expect(footer).toContainElement(
      screen.getByLabelText("Create another goal")
    )
    expect(paused).not.toBeChecked()
    expect(
      screen.queryByText("goals.create.startPausedDescription")
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("create-goal-projects-activation-note")
    ).toBeNull()
  })

  it("lays out the footer as options on the left, then Close, then the primary Create goal button last", () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    const footer = screen
      .getByTestId("create-goal-sheet")
      .querySelector('[data-slot="responsive-dialog-footer"]') as HTMLElement
    const order = [
      screen.getByTestId("create-goal-start-paused-checkbox"),
      screen.getByLabelText("Create another goal"),
      screen.getByTestId("create-goal-close"),
      screen.getByTestId("create-goal-submit"),
    ]
    const focusOrder = Array.from(
      footer.querySelectorAll("button, [role=checkbox]")
    )
    expect(order.map((el) => focusOrder.indexOf(el))).toEqual([0, 1, 2, 3])
    expect(screen.getByTestId("create-goal-close")).toHaveAttribute(
      "data-variant",
      "outline"
    )
  })

  it("shows no helper paragraph in the Projects field", async () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()

    const projects = await screen.findByTestId("create-goal-projects")
    expect(
      within(projects).queryByText("goals.detail.projectsDescription")
    ).not.toBeInTheDocument()
    expect(
      within(projects).queryByText("goals.detail.projectsActivationNote")
    ).not.toBeInTheDocument()
  })

  it("preselects the first character when launched with no prefill and shows the status beside the main column", async () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()

    expect(screen.getByTestId("create-goal-columns")).toHaveClass(
      "@2xl:grid-cols-[minmax(0,1fr)_22rem]"
    )
    expect(screen.getByTestId("create-goal-side-column")).toContainElement(
      screen.getByTestId("create-goal-unit-info")
    )
    expect(screen.getByTestId("create-goal-main-column")).toContainElement(
      screen.getByTestId("create-goal-type-toggle-Rank")
    )
  })

  it("lets a prefilled unit win over the first-character preselect", async () => {
    render(
      <CreateGoalSheet
        open
        onOpenChange={vi.fn()}

        prefill={{
          entityType: "Mow",
          entityId: "mow1" as never,
          goalType: "Unlock",
          projectIds: [],
        }}
      />
    )

    await vi.waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: "Select a unit" })
      ).toHaveTextContent("Stormbird")
    })
  })

  it("does not override a unit the user picked once the list changes", async () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
    await selectCharacter()

    await selectMow()

    await vi.waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: "Select a unit" })
      ).toHaveTextContent("Stormbird")
    })
  })

  it("clears start-paused on the reset that follows a create-another submission", async () => {
    // startPaused configures the goal, so a reset must clear it — unlike createAnother, which
    // configures the form and deliberately survives the same reset.
    createCombinedGoals.mockResolvedValue({
      goals: [{ goalId: "goal-1", projectIds: [] }],
    })
    await seedCharacter(undefined) // locked, so Unlock is offered
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))
    fireEvent.click(screen.getByTestId("create-goal-start-paused-checkbox"))
    fireEvent.click(screen.getByLabelText("Create another goal"))
    expect(
      screen.getByTestId("create-goal-start-paused-checkbox")
    ).toBeChecked()

    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    // The reset clears the paused choice (the first character is preselected again) rather than
    // carrying the previous choice forward.
    await selectCharacter()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-start-paused-checkbox")
      ).not.toBeChecked()
    })
    expect(screen.getByLabelText("Create another goal")).toBeChecked()
  })

  it("submits only the explicitly toggled types, with no rank/progression/ability target for Unlock", async () => {
    createCombinedGoals.mockResolvedValue({ goals: [] })
    await seedCharacter(undefined) // locked, so Unlock is offered
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    // No goal type is preselected — turn Unlock on explicitly.
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(request.goals).toEqual([
      expect.objectContaining({
        goalType: "Unlock",
        // The Campaigns source defaults to the character's only regular shard location (B1) —
        // no rank/progression/ability target exists for Unlock, which is what this test guards.
        config: { acquisitionSources: [{ kind: "Campaign", ids: ["B1"] }] },
        dependsOnIndex: [],
      }),
    ])
  })

  it("creates an Upgrade goal with one target selected from the relevant-upgrades picker", async () => {
    createCombinedGoals.mockResolvedValue({ goals: [] })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Upgrade"))

    fireEvent.click(
      screen.getByRole("combobox", {
        name: "Add an upgrade",
      })
    )
    const listbox = await screen.findByRole("listbox")
    fireEvent.click(within(listbox).getByText("Health Base"))

    const quantityInput = screen.getByRole("spinbutton", {
      name: "Target quantity",
    })
    fireEvent.change(quantityInput, { target: { value: "3" } })

    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(request.goals).toEqual([
      expect.objectContaining({
        goalType: "Upgrade",
        config: {
          upgrade: {
            targets: [{ upgradeId: "h1", quantity: 3 }],
            // The Upgrade card's default rank range, Stone1 -> Stone2.
            rankRange: { start: 0, end: 1 },
          },
        },
        dependsOnIndex: [],
      }),
    ])
  })

  it("offers per-track range selectors for a Machine of War and sends no range while both are unset", async () => {
    createCombinedGoals.mockResolvedValue({ goals: [] })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectMow()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Upgrade")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Upgrade"))

    expect(
      screen.getByTestId("create-goal-upgrade-range-primary")
    ).toBeInTheDocument()
    expect(
      screen.getByTestId("create-goal-upgrade-range-secondary")
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole("combobox", { name: "Add an upgrade" }))
    const listbox = await screen.findByRole("listbox")
    fireEvent.click(within(listbox).getByText("Health Base"))
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    const upgrade = request.goals.find(
      (goal: { goalType: string }) => goal.goalType === "Upgrade"
    )
    expect(upgrade.config.upgrade).toEqual({
      targets: [{ upgradeId: "h1", quantity: 1 }],
    })
  })

  it("shows the required quantity for each upgrade in the picker and prefills the selected quantity from it", async () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Upgrade"))

    fireEvent.click(
      screen.getByRole("combobox", {
        name: "Add an upgrade",
      })
    )
    const listbox = await screen.findByRole("listbox")
    expect(within(listbox).getByText("Health Base")).toBeInTheDocument()
    expect(within(listbox).getByText(/required × \d+/)).toBeInTheDocument()
    // "Crafted Attack" (c1) is crafted — never offered as a direct Upgrade-goal target. It is
    // decomposed into its own base ingredients instead (see characterRelevantUpgradeQuantities).
    expect(
      within(listbox).queryByText("Crafted Attack")
    ).not.toBeInTheDocument()
    fireEvent.click(within(listbox).getByText("Health Base"))

    const quantityInput = screen.getByRole("spinbutton", {
      name: "Target quantity",
    })
    // Stone1 needs h1 once directly plus c1, which is crafted from 2 more h1 — 3 in total.
    expect(quantityInput).toHaveValue(3)
  })

  it("states why submission is blocked while the Upgrade goal has no target, and clears it once one is picked", async () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Upgrade"))

    expect(
      screen.getByTestId("create-goal-issue-Upgrade-materials")
    ).toHaveTextContent(
      "Select at least one upgrade to farm for the Upgrade goal."
    )
    expect(screen.getByTestId("create-goal-issue-summary")).toHaveTextContent(
      "1 problem to fix"
    )
    expect(screen.getByTestId("create-goal-submit")).toBeDisabled()

    fireEvent.click(screen.getByRole("combobox", { name: "Add an upgrade" }))
    const listbox = await screen.findByRole("listbox")
    fireEvent.click(within(listbox).getByText("Health Base"))

    await vi.waitFor(() => {
      expect(
        screen.queryByTestId("create-goal-issue-Upgrade-materials")
      ).not.toBeInTheDocument()
    })
    expect(
      screen.queryByTestId("create-goal-issue-summary")
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("create-goal-submit")).toBeEnabled()
  })

  it("disables and unchecks Rank/Ascension/Ability/Upgrade once the selected character is already maxed out", async () => {
    await seedCharacter({
      rank: lastRank,
      progressionIndex: "Mythic:MythicWings",
      appliedUpgradeSlots: [],
      abilities: [{ level: 60 }, { level: 60 }],
      xpLevel: 60,
    })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()

    await vi.waitFor(() => {
      expect(screen.getByTestId("create-goal-type-toggle-Rank")).toBeDisabled()
    })
    expect(screen.getByTestId("create-goal-type-toggle-Rank")).not.toBeChecked()
    expect(
      screen.getByTestId("create-goal-type-toggle-Ascension")
    ).toBeDisabled()
    expect(screen.getByTestId("create-goal-type-toggle-Ability")).toBeDisabled()
    expect(
      screen.getByTestId("create-goal-type-toggle-Ability")
    ).not.toBeChecked()
    expect(screen.getByTestId("create-goal-type-toggle-Upgrade")).toBeDisabled()
  })

  it("disables the Unlock toggle and shows an already-unlocked hint once the selected character resolves as owned", async () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    // Wait for getPlayerCharacter() to resolve (owned, per the beforeEach seed) — the pre-resolution
    // window still reads as locked, same caveat the other tests here call out.
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Unlock")
      ).toBeDisabled()
    })
    expect(
      screen.getByText("This character is already unlocked.")
    ).toBeVisible()
  })

  it("preselects the first character again after 'create another' even when a Machine of War was submitted", async () => {
    await seedMow(undefined)
    createCombinedGoals.mockResolvedValue({
      goals: [{ goalId: "goal-1", projectIds: [] }],
    })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    await selectMow()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Unlock")
      ).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))
    fireEvent.click(screen.getByLabelText("Create another goal"))
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    // The reset clears the Mow and the same rule preselects the first character again.
    await selectCharacter()
  })

  it("allows an Unlock goal for a locked Machine of War", async () => {
    await seedMow(undefined)
    createCombinedGoals.mockResolvedValue({ goals: [] })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectMow()
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Unlock")
      ).not.toBeDisabled()
    })
    // No goal type is preselected — turn Unlock on explicitly.
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Unlock"))
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(request).toMatchObject({ entityType: "Mow", entityId: "mow1" })
    expect(request.goals).toEqual([
      expect.objectContaining({
        goalType: "Unlock",
        // A MoW has no campaign shard locations at all — the Campaigns source still defaults to
        // enabled, just with nothing to restrict to (unrestricted/auto-pick, the pre-picker
        // default), rather than an empty config.
        config: { acquisitionSources: [{ kind: "Campaign", ids: [] }] },
        dependsOnIndex: [],
      }),
    ])
  })

  it("auto-suggests Unlock for a locked character, with Rank depending on it, showing the level requirement instead of a Level goal", async () => {
    await seedCharacter(undefined)
    createCombinedGoals.mockResolvedValue({ goals: [] })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    // No goal type is preselected — turn Rank on explicitly, which is what triggers the auto-
    // suggested Unlock prerequisite for a locked entity. Stone1 -> Stone2 implies level 3 (a locked
    // character is conservatively assumed to start at level 1), shown on the Rank card only.
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))

    const review = await screen.findByTestId("create-goal-review")
    expect(review).toHaveTextContent("Unlock")
    expect(review).toHaveTextContent("Unlock(prerequisite)")
    expect(review).not.toHaveTextContent("goals.create.goalTypes.Level")
    expect(
      await screen.findByTestId("create-goal-level-requirement")
    ).toBeInTheDocument()

    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(request.goals).toHaveLength(2)
    expect(request.goals[0]).toMatchObject({
      goalType: "Unlock",
      dependsOnIndex: [],
    })
    expect(request.goals[1]).toMatchObject({
      goalType: "Rank",
      dependsOnIndex: [0],
    })
  })

  it("shows the selected owned character's shard count, level, ability levels, rank, and progression", async () => {
    await seedCharacter({
      rank: "Stone2",
      progressionIndex: "Epic:RedOneStar",
      appliedUpgradeSlots: [],
      xpLevel: 20,
      xp: 100,
      shards: 45,
      mythicShards: 0,
      abilities: [
        { abilityId: "a1", level: 3 },
        { abilityId: "a2", level: 2 },
      ],
    })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()

    const info = await screen.findByTestId("create-goal-unit-info")
    await vi.waitFor(() => expect(info).toHaveTextContent("45"))
    expect(info).toHaveTextContent("Shards")
    expect(info).toHaveTextContent("20")
    expect(info).toHaveTextContent("3")
    expect(info).toHaveTextContent("2")
    expect(info).toHaveTextContent("Stone II")
    // The compact progression is one image named by its short text.
    expect(within(info).getByRole("img", { name: / 1★$/ })).toBeInTheDocument()
  })

  it("shows only the Mythic Shard count once an owned character's progression reaches the Mythic tier", async () => {
    await seedCharacter({
      rank: "Adamantine1",
      progressionIndex: "Mythic:OneBlueStar",
      appliedUpgradeSlots: [],
      xpLevel: 55,
      xp: 0,
      shards: 999,
      mythicShards: 12,
      abilities: [],
    })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()

    const info = await screen.findByTestId("create-goal-unit-info")
    await vi.waitFor(() => expect(info).toHaveTextContent("12"))
    expect(info).toHaveTextContent("Mythic shards")
    expect(info).not.toHaveTextContent("999")
  })

  it("shows only a shard count for a locked character", async () => {
    await seedCharacter(undefined)
    await seedInventoryShard({
      unitId: "hero1",
      amount: 7,
      mythicAmount: 0,
    })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()

    const info = await screen.findByTestId("create-goal-unit-info")
    await vi.waitFor(() => expect(info).toHaveTextContent("7"))
    expect(info).toHaveTextContent("Shards")
    expect(info).not.toHaveTextContent("Current level")
    expect(info).not.toHaveTextContent("Current rank")
  })

  it("creates an Ability goal for the selected Machine of War, with no Rank toggle offered", async () => {
    // Owned (mirrors the Character "plain" tests' getPlayerCharacter override) so this test exercises
    // the no-auto-suggestion path — an undefined playerMow would auto-suggest Unlock, like the locked-
    // character test above.
    await seedMow({
      progressionIndex: "Common:None",
      abilities: [],
      appliedUpgradeSlots: [],
    })
    createCombinedGoals.mockResolvedValue({
      goals: [{ goalId: "goal-1", projectIds: [] }],
    })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectMow()
    // Wait for useGoalPrefill's getPlayerMow() to resolve (owned) — before it resolves, isLocked
    // reads its pre-resolution default (locked), which would also auto-suggest Unlock once Ability
    // is turned on below. The Unlock toggle going disabled is the observable sign that the owned
    // data has landed.
    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-type-toggle-Unlock")
      ).toBeDisabled()
    })

    expect(
      screen.queryByTestId("create-goal-type-toggle-Rank")
    ).not.toBeInTheDocument()
    expect(
      screen.getByTestId("create-goal-type-toggle-Ability")
    ).toBeInTheDocument()

    // No goal type is preselected — turn Ability on explicitly.
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Ability"))

    await vi.waitFor(() => {
      expect(
        screen.getByTestId("create-goal-review").querySelectorAll("li")
      ).toHaveLength(1)
    })

    await vi.waitFor(() => {
      expect(screen.getByTestId("create-goal-submit")).not.toBeDisabled()
    })

    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(request).toMatchObject({
      entityType: "Mow",
      entityId: "mow1",
      projects: null,
    })
    expect(request.goals).toHaveLength(1)
    expect(request.goals[0]).toMatchObject({
      goalType: "Ability",
      dependsOnIndex: [],
    })
  })

  it("shows the range message for a typed Ability level above 60 and blocks creation", async () => {
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Ability"))

    setLevel("Active ability, target level", 61)
    expect(
      screen.getByTestId("create-goal-issue-Ability-target")
    ).toHaveTextContent("Choose a level from the current one up to 60.")
    expect(screen.getByTestId("create-goal-submit")).toBeDisabled()
  })

  it("creates a Character Ability goal with independent active and passive targets", async () => {
    await seedCharacter({
      rank: "Silver1",
      progressionIndex: "Rare:FourStars", // ability cap 26
      appliedUpgradeSlots: [],
      xpLevel: 59,
      abilities: [
        { abilityId: "a1", level: 12 },
        { abilityId: "a2", level: 9 },
      ],
    })
    createCombinedGoals.mockResolvedValue({ goals: [{ goalId: "g1" }] })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Ability"))

    // Each track's stepper starts at its own level: no lower, and that level leaves it unchanged.
    setLevel("Active ability, target level", 20)
    setLevel("Passive ability, target level", 9)
    expect(
      screen.getByRole("button", {
        name: "Lower Passive ability, target level",
      })
    ).toBeDisabled()

    await vi.waitFor(() => {
      expect(screen.getByTestId("create-goal-submit")).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(request.goals).toHaveLength(1)
    expect(request.goals[0]).toMatchObject({
      goalType: "Ability",
      dependsOnIndex: [],
      config: {
        ability: {
          activeStart: 12,
          activeEnd: 20,
          passiveStart: 9,
          passiveEnd: 9,
        },
      },
    })
  })

  it("auto-suggests only Ascension, and shows the required level on the goal, when a Character Ability target is above the current rarity cap", async () => {
    await seedCharacter({
      rank: "Silver1",
      progressionIndex: "Rare:FourStars", // ability cap 26
      appliedUpgradeSlots: [],
      xpLevel: 20,
      abilities: [
        { abilityId: "a1", level: 12 },
        { abilityId: "a2", level: 9 },
      ],
    })
    createCombinedGoals.mockResolvedValue({ goals: [{ goalId: "g1" }] })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Ability"))

    setLevel("Active ability, target level", 35)

    // Above the Rare ability cap (26): Ascension is offered. It is also above the current character
    // level (20): the Ability card shows that requirement, but no Level prerequisite is offered.
    await screen.findByTestId("create-goal-include-ascension")
    expect(
      screen.getByTestId("create-goal-level-requirement")
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId("create-goal-include-level")
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(
      request.goals.map((goal: { goalType: string }) => goal.goalType)
    ).toEqual(["Ascension", "Ability"])
    const ability = request.goals.find(
      (goal: { goalType: string }) => goal.goalType === "Ability"
    )
    expect(ability.config.ability).toMatchObject({
      activeStart: 12,
      activeEnd: 35,
    })
  })

  describe("milestones (goal-target-milestones)", () => {
    const seedInFlightGoal = (
      overrides: { goalId: string } & Record<string, unknown>
    ) => {
      const goal = {
        entityType: "Character",
        entityId: "hero1",
        status: "Active",
        projectIds: [],
        ...overrides,
      }
      inFlightGoalsById = new Map([[goal.goalId, goal]])
    }

    async function enableRank() {
      await selectCharacter()
      await vi.waitFor(() => {
        expect(
          screen.getByTestId("create-goal-type-toggle-Rank")
        ).not.toBeDisabled()
      })
      fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
    }

    it("creates a Rank ladder in one request, each milestone depending on the previous", async () => {
      createCombinedGoals.mockResolvedValue({ goals: [] })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await enableRank()

      fireEvent.click(screen.getByTestId("create-goal-rank-add-milestone"))
      fireEvent.click(screen.getByTestId("create-goal-rank-add-milestone"))
      expect(
        screen.getByTestId("create-goal-rank-milestone-1")
      ).toHaveTextContent("Milestone 3")
      await vi.waitFor(() => {
        expect(screen.getAllByTestId("create-goal-review-item")).toHaveLength(3)
      })
      fireEvent.click(screen.getByTestId("create-goal-submit"))

      await vi.waitFor(() => {
        expect(createCombinedGoals).toHaveBeenCalledTimes(1)
      })
      const [request] = createCombinedGoals.mock.calls[0] ?? []
      expect(
        request.goals.map(
          (goal: { config: { rank: { start: number; end: number } } }) => [
            goal.config.rank.start,
            goal.config.rank.end,
          ]
        )
      ).toEqual([
        [0, 1],
        [0, 2],
        [0, 3],
      ])
      expect(
        request.goals.map(
          (goal: { dependsOnIndex: number[] }) => goal.dependsOnIndex
        )
      ).toEqual([[], [0], [1]])
    })

    it("shows the level the last milestone needs", async () => {
      await seedCharacter({
        rank: "Stone1",
        progressionIndex: "Common:None",
        appliedUpgradeSlots: [],
        xpLevel: 1,
        xp: 0,
      })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await enableRank()
      const requirement = () =>
        screen.getByTestId("create-goal-level-requirement")
      await vi.waitFor(() =>
        expect(requirement()).toHaveTextContent("Requires level 3")
      )

      fireEvent.click(screen.getByTestId("create-goal-rank-add-milestone"))
      fireEvent.click(screen.getByTestId("create-goal-rank-add-milestone"))
      // The ladder is now Stone2, Stone3, Iron1.
      await vi.waitFor(() =>
        expect(requirement()).toHaveTextContent(
          `Requires level ${levelRules.rankToLevel.Iron1}`
        )
      )
    })

    it("removes a milestone before submission", async () => {
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await enableRank()

      fireEvent.click(screen.getByTestId("create-goal-rank-add-milestone"))
      fireEvent.click(
        screen.getByRole("button", { name: "Remove milestone 2" })
      )

      expect(
        screen.queryByTestId("create-goal-rank-milestone-0")
      ).not.toBeInTheDocument()
    })

    it("blocks a ladder step that matches an in-flight goal, naming it", async () => {
      seedInFlightGoal({
        goalId: "rank-2",
        goalType: "Rank",
        config: {
          rank: {
            start: 0,
            startPointFive: false,
            startAppliedUpgrades: 0,
            end: 2,
            endPointFive: false,
            endAppliedUpgrades: 0,
          },
        },
      })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await enableRank()

      // The card's own Stone2 target doesn't collide; the added Stone3 milestone does.
      expect(
        screen.queryByTestId("create-goal-slot-conflict")
      ).not.toBeInTheDocument()
      fireEvent.click(screen.getByTestId("create-goal-rank-add-milestone"))

      expect(
        await screen.findByTestId("create-goal-slot-conflict")
      ).toHaveTextContent("Rank goal with the target")
      expect(screen.getByTestId("create-goal-submit")).toBeDisabled()
    })

    it("depends on an in-flight Ascension goal that covers an above-cap target instead of suggesting one", async () => {
      await seedCharacter({
        rank: "Silver1",
        progressionIndex: "Rare:FourStars", // ability cap 26
        appliedUpgradeSlots: [],
        xpLevel: 59,
        abilities: [
          { abilityId: "a1", level: 12 },
          { abilityId: "a2", level: 9 },
        ],
      })
      seedInFlightGoal({
        goalId: "asc-epic",
        goalType: "Ascension",
        config: {
          progression: { start: "Rare:FourStars", end: "Epic:RedOneStar" },
        },
      })
      createCombinedGoals.mockResolvedValue({ goals: [] })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

      await selectCharacter()
      fireEvent.click(screen.getByTestId("create-goal-type-toggle-Ability"))
      setLevel("Active ability, target level", 35)

      expect(
        await screen.findByTestId("create-goal-review-depends-on-existing")
      ).toBeInTheDocument()
      expect(
        screen.queryByTestId("create-goal-include-ascension")
      ).not.toBeInTheDocument()

      fireEvent.click(screen.getByTestId("create-goal-submit"))
      await vi.waitFor(() => {
        expect(createCombinedGoals).toHaveBeenCalledTimes(1)
      })
      const [request] = createCombinedGoals.mock.calls[0] ?? []
      expect(request.goals).toHaveLength(1)
      expect(request.goals[0]).toMatchObject({
        goalType: "Ability",
        dependsOnIndex: [],
        dependsOnGoalIds: ["asc-epic"],
      })
    })
  })

  it("submits every checked project when several are selected", async () => {
    listProjects.mockResolvedValue({
      projects: [
        {
          projectId: "proj-1",
          name: "My Goals",
          isDefault: true,
          status: "Active",
        },
        {
          projectId: "proj-2",
          name: "Event Prep",
          isDefault: false,
          status: "Active",
        },
      ],
    })
    createCombinedGoals.mockResolvedValue({
      goals: [{ goalId: "goal-1", projectIds: [] }],
    })
    render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

    await selectCharacter()
    fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
    fireEvent.click(await screen.findByTestId("create-goal-add-project"))
    fireEvent.click(await screen.findByText("Event Prep"))
    await vi.waitFor(() => {
      expect(screen.getByTestId("create-goal-submit")).not.toBeDisabled()
    })
    fireEvent.click(screen.getByTestId("create-goal-submit"))

    await vi.waitFor(() => {
      expect(createCombinedGoals).toHaveBeenCalledTimes(1)
    })
    const [request] = createCombinedGoals.mock.calls[0] ?? []
    expect(request.projects).toEqual([
      { projectId: "proj-1" },
      { projectId: "proj-2" },
    ])
  })

  describe("consecutive-creation context", () => {
    const twoProjects = {
      projects: [
        {
          projectId: "proj-1",
          name: "My Goals",
          isDefault: true,
          status: "Active",
        },
        {
          projectId: "proj-2",
          name: "Event Prep",
          isDefault: false,
          status: "Active",
        },
      ],
    }

    // Picks hero1, turns Rank on, adds Event Prep and submits (optionally with "Create another").
    async function createRankGoalInBothProjects(createAnother: boolean) {
      await selectCharacter()
      await vi.waitFor(() => {
        expect(
          screen.getByTestId("create-goal-type-toggle-Rank")
        ).not.toBeDisabled()
      })
      fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
      fireEvent.click(await screen.findByTestId("create-goal-add-project"))
      fireEvent.click(await screen.findByText("Event Prep"))
      if (createAnother) {
        fireEvent.click(screen.getByLabelText("Create another goal"))
      }
      fireEvent.click(screen.getByTestId("create-goal-start-paused-checkbox"))
      await vi.waitFor(() => {
        expect(screen.getByTestId("create-goal-submit")).toBeEnabled()
      })
      fireEvent.click(screen.getByTestId("create-goal-submit"))
      await vi.waitFor(() => {
        expect(createCombinedGoals).toHaveBeenCalledTimes(1)
      })
    }

    beforeEach(() => {
      listProjects.mockResolvedValue(twoProjects)
      createCombinedGoals.mockResolvedValue({
        goals: [{ goalId: "goal-1", projectIds: [] }],
      })
    })

    it("offers the last projects and goal type again after 'create another', without the old targets or start-paused", async () => {
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await createRankGoalInBothProjects(true)
      expect(createCombinedGoals.mock.calls[0]?.[0].startPaused).toBe(true)

      await vi.waitFor(() => {
        expect(
          screen.getByTestId("create-goal-start-paused-checkbox")
        ).not.toBeChecked()
      })

      await selectCharacter()
      await vi.waitFor(() => {
        expect(screen.getByTestId("create-goal-type-toggle-Rank")).toBeChecked()
        // The unit resolving as owned (no auto-suggested Unlock goal) is what disables this toggle.
        expect(
          screen.getByTestId("create-goal-type-toggle-Unlock")
        ).toBeDisabled()
      })
      // Offered again, and still editable chips.
      expect(
        screen.getByTestId("create-goal-project-chip-proj-1")
      ).toBeInTheDocument()
      expect(
        screen.getByTestId("create-goal-project-chip-proj-2")
      ).toBeInTheDocument()
      expect(
        screen.getByTestId("create-goal-start-paused-checkbox")
      ).not.toBeChecked()
      await vi.waitFor(() => {
        expect(screen.getByTestId("create-goal-submit")).toBeEnabled()
      })
      fireEvent.click(screen.getByTestId("create-goal-submit"))

      await vi.waitFor(() => {
        expect(createCombinedGoals).toHaveBeenCalledTimes(2)
      })
      const [request] = createCombinedGoals.mock.calls[1] ?? []
      expect(request.projects).toEqual([
        { projectId: "proj-1" },
        { projectId: "proj-2" },
      ])
      expect(request.startPaused).toBeUndefined()
      // Targets are recomputed from the unit (Stone1 -> Stone2 default), not carried over.
      expect(request.goals).toHaveLength(1)
      expect(request.goals[0].config.rank).toMatchObject({ start: 0, end: 1 })
    })

    it("offers the last projects and goal type again when the sheet is reopened after a completed goal", async () => {
      const onOpenChange = vi.fn()
      const { rerender } = render(
        <CreateGoalSheet open onOpenChange={onOpenChange} />
      )
      await createRankGoalInBothProjects(false)
      await vi.waitFor(() => {
        expect(onOpenChange).toHaveBeenCalledWith(false)
      })

      rerender(<CreateGoalSheet open={false} onOpenChange={onOpenChange} />)
      rerender(<CreateGoalSheet open onOpenChange={onOpenChange} />)

      await selectCharacter()
      await vi.waitFor(() => {
        expect(screen.getByTestId("create-goal-type-toggle-Rank")).toBeChecked()
      })
      expect(
        await screen.findByTestId("create-goal-project-chip-proj-2")
      ).toBeInTheDocument()
      expect(
        screen.getByTestId("create-goal-project-chip-proj-1")
      ).toBeInTheDocument()
    })

    it("lets an explicit project-scoped prefill win over the remembered projects", async () => {
      const onOpenChange = vi.fn()
      const { rerender } = render(
        <CreateGoalSheet open onOpenChange={onOpenChange} />
      )
      await createRankGoalInBothProjects(false)
      await vi.waitFor(() => {
        expect(onOpenChange).toHaveBeenCalledWith(false)
      })
      rerender(<CreateGoalSheet open={false} onOpenChange={onOpenChange} />)
      // The launch from Project Detail (or a global entry point used on its route) sends this.
      rerender(
        <CreateGoalSheet
          open
          onOpenChange={onOpenChange}

          prefill={{ projectIds: ["proj-2"] }}
        />
      )

      await selectCharacter()
      expect(
        await screen.findByTestId("create-goal-project-chip-proj-2")
      ).toBeInTheDocument()
      expect(
        screen.queryByTestId("create-goal-project-chip-proj-1")
      ).not.toBeInTheDocument()
    })

    it("leaves a remembered Rank unselected for a Machine of War and carries no invalid target", async () => {
      await seedMow({
        progressionIndex: "Common:None",
        abilities: [],
        appliedUpgradeSlots: [],
      })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await createRankGoalInBothProjects(true)
      await vi.waitFor(() => {
        expect(
          screen.getByTestId("create-goal-start-paused-checkbox")
        ).not.toBeChecked()
      })

      await selectMow()
      await vi.waitFor(() => {
        expect(
          screen.getByTestId("create-goal-type-toggle-Ability")
        ).toBeInTheDocument()
      })
      expect(
        screen.queryByTestId("create-goal-type-toggle-Rank")
      ).not.toBeInTheDocument()
      expect(
        screen.getByTestId("create-goal-type-toggle-Ability")
      ).not.toBeChecked()
      expect(
        screen.queryByTestId("create-goal-type-card-Rank")
      ).not.toBeInTheDocument()
      expect(screen.getByTestId("create-goal-submit")).toBeDisabled()
    })

    it("keeps the draft when creation fails", async () => {
      createCombinedGoals.mockRejectedValue(new Error("boom"))
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()
      await vi.waitFor(() => {
        expect(
          screen.getByTestId("create-goal-type-toggle-Rank")
        ).not.toBeDisabled()
      })
      fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
      fireEvent.click(await screen.findByTestId("create-goal-add-project"))
      fireEvent.click(await screen.findByText("Event Prep"))
      await vi.waitFor(() => {
        expect(screen.getByTestId("create-goal-submit")).toBeEnabled()
      })
      fireEvent.click(screen.getByTestId("create-goal-submit"))

      await vi.waitFor(() => {
        expect(screen.getByTestId("create-goal-error")).toBeInTheDocument()
      })
      // The unit, goal type and projects are exactly as the user left them.
      expect(screen.getByTestId("create-goal-type-toggle-Rank")).toBeChecked()
      expect(
        screen.getByTestId("create-goal-project-chip-proj-2")
      ).toBeInTheDocument()
    })
  })

  describe("inline project creation", () => {
    const projects = [
      {
        projectId: "proj-1",
        name: "My Goals",
        isDefault: true,
        status: "Active",
      },
    ]

    async function openPickerAndType(text: string) {
      fireEvent.click(await screen.findByTestId("create-goal-add-project"))
      fireEvent.change(await screen.findByPlaceholderText("Search projects"), {
        target: { value: text },
      })
    }

    it("creates and selects a project without submitting the goal, then submits with it", async () => {
      listProjects.mockResolvedValue({ projects })
      // Like the server, a created project shows up in the refreshed list.
      createProject.mockImplementation((request: { name: string }) => {
        const created = {
          projectId: "proj-new",
          name: request.name,
          isDefault: false,
          status: "Active",
        }
        listProjects.mockResolvedValue({ projects: [...projects, created] })
        return Promise.resolve(created)
      })
      createCombinedGoals.mockResolvedValue({
        goals: [{ goalId: "goal-1", projectIds: [] }],
      })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

      await selectCharacter()
      fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
      await openPickerAndType("Brand new")
      // Typing alone creates nothing.
      expect(createProject).not.toHaveBeenCalled()
      fireEvent.click(await screen.findByTestId("create-goal-create-project"))

      expect(
        await screen.findByTestId("create-goal-project-chip-proj-new")
      ).toBeInTheDocument()
      expect(createProject).toHaveBeenCalledExactlyOnceWith({
        name: "Brand new",
        description: null,
        color: expect.stringMatching(/^#[\da-f]{6}$/),
      })
      // The goal draft is intact and nothing was submitted.
      expect(createCombinedGoals).not.toHaveBeenCalled()
      expect(screen.getByTestId("create-goal-type-toggle-Rank")).toBeVisible()

      await vi.waitFor(() => {
        expect(screen.getByTestId("create-goal-submit")).not.toBeDisabled()
      })
      fireEvent.click(screen.getByTestId("create-goal-submit"))
      await vi.waitFor(() => {
        expect(createCombinedGoals).toHaveBeenCalledTimes(1)
      })
      const [request] = createCombinedGoals.mock.calls[0] ?? []
      expect(request.projects).toEqual([
        { projectId: "proj-1" },
        { projectId: "proj-new" },
      ])
    })

    it("keeps the draft and typed name on failure and offers no Create for an existing name", async () => {
      listProjects.mockResolvedValue({ projects })
      createProject.mockRejectedValueOnce(new Error("offline"))
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)

      await selectCharacter()
      fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
      await openPickerAndType("my goals")
      expect(
        screen.queryByTestId("create-goal-create-project")
      ).not.toBeInTheDocument()

      fireEvent.change(screen.getByPlaceholderText("Search projects"), {
        target: { value: "Brand new" },
      })
      fireEvent.click(await screen.findByTestId("create-goal-create-project"))

      expect(
        await screen.findByTestId("create-goal-create-project-error")
      ).toHaveTextContent(
        "Couldn't create the project. Check your connection and try again."
      )
      expect(screen.getByPlaceholderText("Search projects")).toHaveValue(
        "Brand new"
      )
      expect(
        screen.queryByTestId("create-goal-project-chip-proj-new")
      ).not.toBeInTheDocument()
      expect(createCombinedGoals).not.toHaveBeenCalled()
    })
  })

  describe("polish-goal-dialogs", () => {
    const rankGoal = (goalId: string, end: number) => ({
      goalId,
      entityType: "Character",
      entityId: "hero1",
      goalType: "Rank",
      status: "Active",
      projectIds: [],
      config: {
        rank: {
          start: 0,
          startPointFive: false,
          startAppliedUpgrades: 0,
          end,
          endPointFive: false,
          endAppliedUpgrades: 0,
        },
      },
    })
    const withGoals = (...goals: { goalId: string }[]) => {
      inFlightGoalsById = new Map(goals.map((goal) => [goal.goalId, goal]))
    }
    async function enable(kind: string) {
      await vi.waitFor(() => {
        expect(
          screen.getByTestId(`create-goal-type-toggle-${kind}`)
        ).not.toBeDisabled()
      })
      fireEvent.click(screen.getByTestId(`create-goal-type-toggle-${kind}`))
    }
    function asMobile() {
      const matchMedia = vi.mocked(window.matchMedia)
      const original = matchMedia.getMockImplementation()
      matchMedia.mockImplementation(
        (query: string) =>
          // The mock returns a plain object, so copying its fields keeps everything.
          Object.assign({}, original?.(query), { matches: true }) as never
      )
      return () => {
        if (original) matchMedia.mockImplementation(original)
      }
    }

    it("defaults Rank to the first target no in-flight goal holds and marks taken targets", async () => {
      withGoals(rankGoal("stone2", 1))
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()
      await enable("Rank")

      const ladder = screen.getByTestId("create-goal-rank-end")
      expect(
        within(ladder).getByRole("radio", { checked: true })
      ).toHaveAccessibleName("Stone III")
      expect(
        screen.queryByTestId("create-goal-slot-conflict")
      ).not.toBeInTheDocument()
      const taken = within(ladder).getByRole("radio", {
        name: "Stone II, Already a goal",
      })
      expect(taken).toHaveAttribute("aria-disabled", "true")
    })

    it("defaults Ascension to the next step, the picker's first option", async () => {
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()
      await enable("Ascension")

      expect(
        screen.queryByText("The selected progression has already been reached.")
      ).not.toBeInTheDocument()
      expect(
        within(screen.getByTestId("create-goal-ascension-end")).getByRole(
          "radio",
          { checked: true }
        )
      ).toHaveAccessibleName("Common 1★")
    })

    it("shows every problem inline at once, counts them beside submit, and moves focus from the summary", async () => {
      withGoals(rankGoal("stone2", 1))
      render(
        <CreateGoalSheet
          onOpenChange={vi.fn()}
          open
          prefill={{
            entityType: "Character",
            entityId: "hero1" as never,
            goalType: "Rank",
            rankEnd: "Stone2" as never,
          }}
        />
      )
      await selectCharacter()
      await enable("Upgrade")

      const conflict = await screen.findByTestId("create-goal-slot-conflict")
      expect(
        within(screen.getByTestId("create-goal-type-card-Rank")).getByTestId(
          "create-goal-slot-conflict"
        )
      ).toBe(conflict)
      expect(
        within(screen.getByTestId("create-goal-type-card-Upgrade")).getByTestId(
          "create-goal-issue-Upgrade-materials"
        )
      ).toBeInTheDocument()
      const trigger = screen.getByTestId("create-goal-rank-end")
      expect(trigger).toHaveAttribute("aria-invalid", "true")
      expect(trigger).toHaveAccessibleDescription(
        expect.stringContaining("Rank goal with the target")
      )
      const summary = screen.getByTestId("create-goal-issue-summary")
      expect(summary).toHaveTextContent("2 problems to fix")

      // The Rank card is collapsed (Upgrade was enabled last): following its issue expands it first.
      expect(screen.getByTestId("create-goal-type-card-Rank")).toHaveAttribute(
        "data-expanded",
        "false"
      )
      expect(
        screen.getByTestId("create-goal-type-card-Rank-issue-count")
      ).toHaveTextContent("1 problem")
      fireEvent.click(summary)
      const items = await screen.findAllByTestId(
        "create-goal-issue-summary-item"
      )
      // Card order: Upgrade's card comes before Rank's.
      expect(items.map((item) => item.textContent)).toEqual([
        expect.stringContaining("Upgrade"),
        expect.stringContaining("Rank"),
      ])
      fireEvent.click(items[1]!)
      await vi.waitFor(() => {
        expect(
          within(screen.getByTestId("create-goal-rank-end")).getByRole(
            "radio",
            { checked: true }
          )
        ).toHaveFocus()
      })
      expect(screen.getByTestId("create-goal-type-card-Rank")).toHaveAttribute(
        "data-expanded",
        "true"
      )
    })

    it("validates Upgrade quantities inline without clamping, and shows the owned count", async () => {
      await seedPlayerData({
        "inventory-upgrades": [{ upgradeId: "h1", amount: 13 }],
      })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()
      await enable("Upgrade")
      fireEvent.click(screen.getByRole("combobox", { name: "Add an upgrade" }))
      fireEvent.click(
        within(await screen.findByRole("listbox")).getByText("Health Base")
      )
      const quantity = await screen.findByRole("spinbutton", {
        name: "Target quantity",
      })
      const row = screen.getByTestId("create-goal-upgrade-target-h1")
      await vi.waitFor(() => {
        expect(within(row).getByText("own 13")).toBeInTheDocument()
      })

      fireEvent.change(quantity, { target: { value: "" } })
      expect(quantity).toHaveValue(null)
      expect(quantity).toHaveAttribute("aria-invalid", "true")
      expect(row).toHaveTextContent("Enter a whole number from 1 to 10,000.")
      expect(screen.getByTestId("create-goal-submit")).toBeDisabled()

      fireEvent.change(quantity, { target: { value: "0" } })
      expect(quantity).toHaveValue(0)
      expect(row).toHaveTextContent("Enter a whole number from 1 to 10,000.")

      fireEvent.change(quantity, { target: { value: "10" } })
      expect(quantity).toHaveValue(10)
      expect(
        screen.getByTestId("create-goal-upgrade-target-h1-already-met")
      ).toBeInTheDocument()
      await vi.waitFor(() => {
        expect(screen.getByTestId("create-goal-submit")).toBeEnabled()
      })
    })

    it("disables Unlock when an Unlock goal exists, offers to open it, and suggests no new one", async () => {
      await seedCharacter(undefined)
      withGoals({
        goalId: "unlock-1",
        entityType: "Character",
        entityId: "hero1",
        goalType: "Unlock",
        status: "Active",
        projectIds: [],
        config: {},
      } as never)
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()

      expect(
        screen.getByTestId("create-goal-type-toggle-Unlock")
      ).toBeDisabled()
      const hint = screen.getByTestId("create-goal-unlock-existing")
      expect(hint).toHaveTextContent(
        "There's already an Unlock goal for this unit."
      )
      expect(
        within(hint).getByRole("link", { name: "Open goal" })
      ).toHaveAttribute("href", "/plan/goals?goal=unlock-1")
      fireEvent.click(screen.getByTestId("create-goal-type-toggle-Rank"))
      await screen.findByTestId("create-goal-type-card-Rank")
      expect(
        screen.queryByTestId("create-goal-include-unlock")
      ).not.toBeInTheDocument()
    })

    it("words the owned-unit hint for a Machine of War", async () => {
      await seedMow({
        progressionIndex: "Common:None",
        abilities: [],
        appliedUpgradeSlots: [],
      })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectMow()

      expect(
        await screen.findByText("This Machine of War is already unlocked.")
      ).toBeInTheDocument()
      expect(
        screen.queryByText("This character is already unlocked.")
      ).not.toBeInTheDocument()
    })

    it("states why a Machine of War's Ability resources are empty instead of an empty box", async () => {
      await seedMow({
        progressionIndex: "Common:None",
        abilities: [],
        appliedUpgradeSlots: [],
      })
      // Everything the first level needs is owned, so nothing is left to farm.
      await seedPlayerData({
        "inventory-upgrades": [{ upgradeId: "h1", amount: 99 }],
      })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectMow()
      await enable("Ability")

      await vi.waitFor(() => {
        expect(
          screen.getByTestId("create-goal-ability-preview")
        ).toHaveTextContent("No upgrades are needed for the selected levels.")
      })
    })

    it("reviews each goal with its range in card order, and holds the estimate while there are problems", async () => {
      listProjects.mockResolvedValue({
        projects: [
          {
            projectId: "proj-1",
            name: "My Goals",
            isDefault: true,
            status: "Active",
            color: null,
          },
        ],
      })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()
      await enable("Rank")
      await enable("Ascension")

      const items = await screen.findAllByTestId("create-goal-review-item")
      expect(items.map((item) => item.textContent)).toEqual([
        expect.stringMatching(/^Ascension:/),
        expect.stringMatching(/^Rank:Stone I.*Stone II/),
      ])

      await enable("Upgrade")
      expect(
        await screen.findByTestId("create-goal-project-estimate-proj-1")
      ).toHaveTextContent(
        "My Goals: the estimate appears once the problems are fixed"
      )
      expect(screen.getByTestId("create-goal-review")).not.toHaveTextContent(
        "calculating"
      )
    })

    it("shows an empty state until a goal type is chosen", async () => {
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()

      expect(screen.getByTestId("create-goal-empty-state")).toHaveTextContent(
        "Choose a goal type above to start."
      )
      await enable("Rank")
      expect(
        screen.queryByTestId("create-goal-empty-state")
      ).not.toBeInTheDocument()
    })

    it("expands only the newest card; a collapsed card shows its range and toggles from its header", async () => {
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()
      await enable("Rank")
      const rankCard = screen.getByTestId("create-goal-type-card-Rank")
      expect(rankCard).toHaveAttribute("data-expanded", "true")

      await enable("Ascension")
      expect(rankCard).toHaveAttribute("data-expanded", "false")
      expect(
        screen.getByTestId("create-goal-type-card-Ascension")
      ).toHaveAttribute("data-expanded", "true")
      const header = screen.getByTestId("create-goal-type-card-Rank-header")
      expect(header).toHaveAttribute("aria-expanded", "false")
      expect(header).toHaveTextContent(/Rank.*Stone I.*Stone II/)

      fireEvent.click(header)
      expect(rankCard).toHaveAttribute("data-expanded", "true")
      expect(
        screen.getByTestId("create-goal-type-card-Ascension")
      ).toHaveAttribute("data-expanded", "false")
    })

    it("brings a newly enabled card into view without moving focus", async () => {
      const scrollIntoView = vi
        .spyOn(HTMLElement.prototype, "scrollIntoView")
        .mockImplementation(() => {})
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()
      const checkbox = screen.getByTestId("create-goal-type-toggle-Rank")
      checkbox.focus()
      await enable("Rank")

      await vi.waitFor(() => {
        expect(scrollIntoView.mock.contexts).toContain(
          screen.getByTestId("create-goal-type-card-Rank")
        )
      })
      expect(checkbox).toHaveFocus()
    })

    it("keeps the options in the footer on desktop", async () => {
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()

      const footer = screen
        .getByTestId("create-goal-sheet")
        .querySelector('[data-slot="responsive-dialog-footer"]')
      expect(footer).toContainElement(
        screen.getByTestId("create-goal-footer-options")
      )
    })

    describe("mobile step flow (unify-goal-composer)", () => {
      const footerButtons = () =>
        [
          ...screen
            .getByTestId("create-goal-sheet")
            .querySelector('[data-slot="responsive-dialog-footer"]')!
            .querySelectorAll("button"),
        ].map((button) => button.textContent)
      const currentStep = () =>
        within(screen.getByTestId("create-goal-step-indicator"))
          .getAllByRole("listitem")
          .find((item) => item.getAttribute("aria-current") === "step")
      const next = () => screen.getByRole("button", { name: "Next" })

      it("shows no step indicator on desktop", async () => {
        render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
        await selectCharacter()
        expect(
          screen.queryByTestId("create-goal-step-indicator")
        ).not.toBeInTheDocument()
        expect(screen.queryByRole("button", { name: "Next" })).toBeNull()
      })

      it("walks a plain launch from Unit to Goals to Review, keeping values on Back", async () => {
        const restore = asMobile()
        try {
          render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
          await selectCharacter()

          // Unit: the picker and the full status, step 1 of 3.
          expect(currentStep()).toHaveTextContent("Step 1 of 3:1Unit")
          expect(
            screen.queryByTestId("create-goal-unit-status-summary")
          ).not.toBeInTheDocument()
          expect(footerButtons()).toEqual(["Close", "Next"])

          // Goals: the one-line status, the types and an empty state; Next waits for a goal type.
          fireEvent.click(next())
          expect(currentStep()).toHaveTextContent("Goals")
          expect(
            screen.getByTestId("create-goal-unit-status-summary-toggle")
          ).toHaveAttribute("aria-expanded", "false")
          expect(
            screen.getByTestId("create-goal-empty-state")
          ).toHaveTextContent("Choose a goal type")
          expect(next()).toBeDisabled()
          await enable("Rank")
          pickStep("create-goal-rank-end", "Silver I")
          await vi.waitFor(() => expect(next()).toBeEnabled())
          expect(footerButtons()).toEqual(["Back", "Next"])

          // Review: projects, the options above the review, and Create goal.
          const nextButton = next()
          fireEvent.click(nextButton)
          expect(currentStep()).toHaveTextContent("Review")
          // Create goal is a fresh node, never the tapped Next turned into a submit button mid-click.
          expect(nextButton).not.toBeInTheDocument()
          expect(nextButton).toHaveAttribute("type", "button")
          const options = screen.getByTestId("create-goal-footer-options")
          const review = screen.getByTestId("create-goal-review")
          expect(
            options.compareDocumentPosition(review) &
              Node.DOCUMENT_POSITION_FOLLOWING
          ).toBeTruthy()
          expect(screen.getByTestId("create-goal-projects")).toBeInTheDocument()
          expect(footerButtons()).toEqual(["Back", "Create goal"])

          fireEvent.click(screen.getByRole("button", { name: "Back" }))
          expect(currentStep()).toHaveTextContent("Goals")
          expect(
            within(screen.getByTestId("create-goal-rank-end")).getByRole(
              "radio",
              { checked: true }
            )
          ).toHaveAccessibleName("Silver I")
        } finally {
          restore()
        }
      })

      it("starts a launch that carries a unit at Goals, with Back to Unit", async () => {
        const restore = asMobile()
        try {
          render(
            <CreateGoalSheet
              onOpenChange={vi.fn()}
              open
              prefill={{ entityType: "Character", entityId: "hero1" as never }}
            />
          )
          await vi.waitFor(() => {
            expect(currentStep()).toHaveTextContent("Goals")
          })
          fireEvent.click(screen.getByRole("button", { name: "Back" }))
          expect(currentStep()).toHaveTextContent("Unit")
        } finally {
          restore()
        }
      })

      it("blocks Next on Goals while Upgrade has no material, with the problem beside it", async () => {
        const restore = asMobile()
        try {
          render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
          await selectCharacter()
          fireEvent.click(next())
          await enable("Upgrade")

          expect(next()).toBeDisabled()
          expect(
            screen.getByTestId("create-goal-issue-summary")
          ).toHaveTextContent("1 problem to fix")
          fireEvent.click(
            screen.getByRole("combobox", { name: "Add an upgrade" })
          )
          fireEvent.click(
            within(await screen.findByRole("listbox")).getByText("Health Base")
          )
          await vi.waitFor(() => expect(next()).toBeEnabled())
          expect(
            screen.queryByTestId("create-goal-issue-summary")
          ).not.toBeInTheDocument()
        } finally {
          restore()
        }
      })

      it("returns to Unit after a 'create another' success, showing the newly preselected unit", async () => {
        createCombinedGoals.mockResolvedValue({
          goals: [{ goalId: "goal-1", projectIds: [] }],
        })
        const restore = asMobile()
        try {
          render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
          await selectCharacter()
          fireEvent.click(
            screen.getByRole("combobox", { name: "Select a unit" })
          )
          fireEvent.click(await screen.findByText("Hero Two"))
          fireEvent.click(next())
          await enable("Rank")
          await vi.waitFor(() => expect(next()).toBeEnabled())
          fireEvent.click(next())
          fireEvent.click(
            screen.getByRole("checkbox", { name: "Create another goal" })
          )
          fireEvent.click(screen.getByRole("button", { name: "Create goal" }))

          await vi.waitFor(() => {
            expect(currentStep()).toHaveTextContent("Unit")
          })
          expect(createCombinedGoals.mock.calls[0]?.[0]).toMatchObject({
            entityId: "hero2",
          })
          // The reset preselects the first character again; the Unit step shows it.
          await selectCharacter()
        } finally {
          restore()
        }
      })
    })

    it("sends a separate note per goal type card and places the goals last by default", async () => {
      createCombinedGoals.mockResolvedValue({ goals: [] })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()
      await enable("Rank")
      fireEvent.click(screen.getByTestId("create-goal-add-note-Rank"))
      fireEvent.change(
        within(screen.getByTestId("create-goal-note-Rank")).getByRole(
          "textbox",
          { name: "Notes" }
        ),
        { target: { value: "For Guild Raid" } }
      )
      await enable("Ascension")
      fireEvent.click(screen.getByTestId("create-goal-add-note-Ascension"))
      fireEvent.change(
        within(screen.getByTestId("create-goal-note-Ascension")).getByRole(
          "textbox",
          { name: "Notes" }
        ),
        { target: { value: "Later" } }
      )
      expect(
        screen.getByTestId("create-goal-priority-select")
      ).toHaveTextContent("1 of 1 (last)")

      await vi.waitFor(() => {
        expect(screen.getByTestId("create-goal-submit")).toBeEnabled()
      })
      fireEvent.click(screen.getByTestId("create-goal-submit"))
      await vi.waitFor(() => {
        expect(createCombinedGoals).toHaveBeenCalledTimes(1)
      })
      const [request] = createCombinedGoals.mock.calls[0] ?? []
      expect(request).not.toHaveProperty("position")
      const byType = Object.fromEntries(
        request.goals.map((goal: { goalType: string; notes?: string }) => [
          goal.goalType,
          goal.notes,
        ])
      )
      expect(byType).toEqual({ Ascension: "Later", Rank: "For Guild Raid" })
    })

    it("names each goal-type checkbox by its label and toggles it from the label text", async () => {
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()

      const ascension = screen.getByRole("checkbox", { name: "Ascension" })
      expect(ascension).not.toBeChecked()
      fireEvent.click(screen.getByText("Ascension", { selector: "label" }))
      expect(ascension).toBeChecked()
      expect(
        screen
          .getByRole("checkbox", { name: "Ascension" })
          .closest("[data-slot=field]")
      ).toHaveClass("pointer-coarse:min-h-12")
    })

    it("gives each project chip's remove control a hit area of at least 24px", async () => {
      listProjects.mockResolvedValue({
        projects: [
          {
            projectId: "proj-1",
            name: "My Goals",
            isDefault: true,
            status: "Active",
            color: null,
          },
        ],
      })
      render(<CreateGoalSheet open onOpenChange={vi.fn()} />)
      await selectCharacter()

      const remove = await screen.findByRole("button", {
        name: /Remove.*My Goals/,
      })
      // 16px control (12px icon + 2px padding) plus a 4px ::after inset on every side.
      expect(remove).toHaveClass("relative", "after:absolute", "after:-inset-1")
      expect(remove.closest("[data-slot=badge]")).toHaveClass(
        "overflow-visible"
      )
    })
  })
})
