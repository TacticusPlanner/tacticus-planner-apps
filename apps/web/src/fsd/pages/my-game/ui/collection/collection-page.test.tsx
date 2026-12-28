import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import userEvent from "@testing-library/user-event"
import type { i18n as I18n } from "i18next"
import { I18nextProvider } from "react-i18next"
import { MemoryRouter, Route, Routes, useLocation } from "react-router"
import type { Rarity, UnitId } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import type { Team } from "@/entities/team"
import { readUnitOrigin } from "@/entities/unit"
import type { TourPageSteps } from "@/shared/tour"
import { createTestI18n } from "@/test/i18n"
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@/test/render"
import { setViewportWidth } from "@/test/viewport"

import type { CollectionQuery } from "../../model/collection-query"
import { buildCollectionView } from "../../model/collection-view"
import type {
  CollectionCatalog,
  CollectionRoster,
} from "../../model/collection-view"
import type { CollectionCompareState } from "../../model/use-collection-compare"
import type { CollectionGoalsState } from "../../model/use-collection-goals"
import type { CollectionTeamsState } from "../../model/use-collection-teams"
import type {
  CollectionViewState,
  QuickFilterAvailability,
} from "../../model/use-collection-view"

// `build` lists the page's own query, so toolbar changes reach the rendered list.
const viewState = vi.hoisted(() => ({
  current: { status: "loading" } as CollectionViewState,
  build: undefined as
    | ((
        query: CollectionQuery,
        teams: CollectionTeamsState | undefined,
        goals: CollectionGoalsState | undefined
      ) => CollectionViewState)
    | undefined,
}))
vi.mock("../../model/use-collection-view", () => ({
  // The teams and goals come from the page's own calls, so the page must pass them on.
  useCollectionView: (
    query: CollectionQuery,
    _roster: unknown,
    teams?: CollectionTeamsState,
    goals?: CollectionGoalsState
  ) => viewState.build?.(query, teams, goals) ?? viewState.current,
}))

// The units with goals; the default is a guest's (none).
const goalsState = vi.hoisted(() => ({
  current: { status: "unavailable" } as CollectionGoalsState,
}))
vi.mock("../../model/use-collection-goals", () => ({
  useCollectionGoals: () => goalsState.current,
}))

// The player's teams; the default is a guest's (none).
const teamsState = vi.hoisted(() => ({
  current: { status: "unavailable" } as CollectionTeamsState,
}))
vi.mock("../../model/use-collection-teams", () => ({
  useCollectionTeams: () => {
    const state = teamsState.current
    const offered = state.status === "ready" ? state.teams : []
    const ids =
      state.status === "ready" ? offered.map((team) => team.id) : undefined
    return { state, offered, ids }
  },
}))

vi.mock("@/features/unit-filters", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/unit-filters")>()),
  useUnitFilterOptions: () => ({
    factions: [
      { id: "Ultramarines", name: "Ultramarines", alliance: "Imperial" },
      { id: "BlackLegion", name: "Black Legion", alliance: "Chaos" },
    ],
    hits: [1, 2, 3],
    movements: [3],
    ranges: [2],
    damageTypes: [{ id: "Bolter", name: "Bolter" }],
    traits: [{ id: "Psyker", name: "Psyker" }],
    shardSources: ["Elite", "none"],
  }),
}))

const sync = vi.hoisted(() => ({
  isSyncing: false,
  statusText: "Never synced",
  syncDisabled: false,
  cooldownMinutes: null,
  syncNow: vi.fn(),
}))
vi.mock("@/features/player-data-sync", () => ({
  usePlayerDataSyncStatus: () => sync,
}))

const msal = vi.hoisted(() => ({
  loginRedirect: vi.fn(),
  authenticated: false,
}))
vi.mock("@azure/msal-react", () => ({
  useMsal: () => ({
    inProgress: "none",
    instance: { loginRedirect: msal.loginRedirect },
  }),
  useIsAuthenticated: () => msal.authenticated,
}))

// Compare mode's own data is covered by its model tests; here the page only renders its states.
const compareState = vi.hoisted(() => ({
  current: { mode: "off" } as CollectionCompareState,
}))
vi.mock("../../model/use-collection-compare", () => ({
  useCollectionCompare: () => ({
    state: compareState.current,
    toRoster: undefined,
  }),
}))
vi.mock("@/entities/roster-snapshot", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/roster-snapshot")>()),
  useRosterSnapshots: () => ({
    data: { limit: 20, count: 20, items: [] },
  }),
  useCreateRosterSnapshot: () => ({ mutate: vi.fn(), reset: vi.fn() }),
  useRenameRosterSnapshot: () => ({ mutate: vi.fn() }),
  useDeleteRosterSnapshot: () => ({ mutate: vi.fn() }),
}))
vi.mock("@/shared/player-data-status", () => ({
  usePlayerDataStatus: () => ({ lastSyncedAt: null, syncNow: vi.fn() }),
}))

// The dialog's own behavior is covered by its feature tests; here it lists the units it was given.
vi.mock("@/features/goal-planning", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/goal-planning")>()),
  BulkGoalDialog: ({
    open,
    units,
    onCreated,
  }: {
    open: boolean
    units: readonly { name: string }[]
    onCreated: () => void
  }) =>
    open ? (
      <div data-testid="bulk-goal-dialog">
        {units.map((unit) => unit.name).join(", ")}
        <button onClick={onCreated} type="button">
          created
        </button>
      </div>
    ) : null,
}))

const tour = vi.hoisted(() => ({
  steps: undefined as TourPageSteps | undefined,
}))
vi.mock("@/shared/tour", () => ({
  useTourPageSteps: (steps: TourPageSteps) => {
    tour.steps = steps
  },
}))

// The dialog's own behavior is covered by the data-export widget's tests; here it shows how it opened.
vi.mock("@/widgets/data-export", () => ({
  ExportDataDialog: ({
    open,
    initialSections,
    source,
  }: {
    open: boolean
    initialSections?: readonly string[]
    source?: string
  }) =>
    open ? (
      <div data-source={source} data-testid="export-data-dialog-stub">
        {initialSections?.join(",")}
      </div>
    ) : null,
}))

import { CollectionPage } from "./collection-page"
import { readPreference, storedPreference, writePreference } from "@/shared/lib"

/** Opens a Radix dropdown menu (it opens on pointer down, which jsdom's click does not send). */
/** The name a tile or Roster row shows. */
function shownName(unit: HTMLElement) {
  return within(unit).getByTestId(/^unit-(tile|row)-name$/).textContent
}

function openMenu(trigger: HTMLElement) {
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false })
}

type PlayerCharacter = PlayerDataChunkDto<"characters">[number]

// Every character's combat properties; the toolbar tests only filter on name, alliance and rarity.
const combat = {
  meleeDamage: "Bolter",
  meleeHits: 2,
  rangedDamage: null,
  rangedHits: null,
  rangeDistance: null,
  movement: 3,
  traits: [],
  activeAbilityDamage: [],
  passiveAbilityDamage: [],
  shardLocations: [],
  equipmentSlots: ["I_Crit", "I_Block", "I_Defensive"],
}

const catalog = {
  characters: [
    {
      ...combat,
      id: "ultraTitus",
      name: "Titus",
      faction: "Ultramarines",
      alliance: "Imperial",
      initialRarity: "Epic",
    },
    {
      ...combat,
      id: "ultraCalgar",
      name: "Marneus Calgar",
      faction: "Ultramarines",
      alliance: "Imperial",
      initialRarity: "Legendary",
    },
    {
      ...combat,
      traits: ["Psyker"],
      id: "blackHaarken",
      name: "Haarken Worldclaimer",
      faction: "BlackLegion",
      alliance: "Chaos",
      initialRarity: "Epic",
    },
  ],
  mows: [
    {
      id: "ultraDreadnought",
      name: "Dreadnought",
      faction: "Ultramarines",
      alliance: "Imperial",
    },
  ],
  unlockShardCosts: [
    { rarity: "Epic" as Rarity, shards: 250 },
    { rarity: "Legendary" as Rarity, shards: 400 },
  ],
  equipmentRarity: new Map(),
} as unknown as CollectionCatalog

const names: Record<string, string> = {
  ultraTitus: "Titus",
  ultraCalgar: "Marneus Calgar",
  blackHaarken: "Haarken",
  ultraDreadnought: "Galatian",
}

const titus = {
  unitId: "ultraTitus" as UnitId,
  progressionIndex: "Legendary:RedFourStars",
  rank: "Gold1",
  xp: 0,
  xpLevel: 45,
  shards: 120,
  mythicShards: 4,
  abilities: [
    { abilityId: "a", level: 40 },
    { abilityId: "p", level: 38 },
  ],
  appliedUpgradeSlots: [],
  equippedItems: [],
} as unknown as PlayerCharacter

const labels = {
  unitName: (_kind: string, id: string) => names[id] ?? id,
  factionName: (id: string) =>
    ({ Ultramarines: "Ultramarines", BlackLegion: "Black Legion" })[id] ?? id,
  locale: "en",
}

type QuickFilters = Extract<
  CollectionViewState,
  { status: "ready" }
>["quickFilters"]

function quickFilters(
  availability: QuickFilterAvailability,
  overrides: Partial<QuickFilters> = {}
): QuickFilters {
  return {
    readyToRankUp: availability,
    needToAscend: availability,
    canPromote: availability,
    canAscend: availability,
    needToLevel: availability,
    blueStarReady: availability,
    missingEquipment: availability,
    abilitiesBehindLevel: availability,
    ...overrides,
  }
}

function ready(
  roster: CollectionRoster,
  quick: QuickFilters = quickFilters(
    roster.state === "signedIn" && roster.characters && roster.mows
      ? "available"
      : "needsRoster"
  )
) {
  const state = {
    status: "ready" as const,
    retry: vi.fn(),
    quickFilters: quick,
    view: buildCollectionView(catalog, roster, labels),
  }
  viewState.current = state
  // Like the real hook, teams and goals that are not read do not narrow the list.
  viewState.build = (
    query,
    teams = { status: "unavailable" },
    goals = { status: "unavailable" }
  ) => {
    return {
      ...state,
      view: buildCollectionView(
        catalog,
        roster,
        labels,
        {
          ...query,
          teams: teams.status === "ready" ? query.teams : [],
          goals: goals.status === "ready" ? query.goals : null,
        },
        {
          teams: teams.status === "ready" ? teams.teams : undefined,
          goalUnitIds: goals.status === "ready" ? goals.unitIds : undefined,
        }
      ),
    }
  }
}

const synced: CollectionRoster = {
  state: "signedIn",
  characters: [titus],
  mows: [],
  shards: [{ unitId: "ultraCalgar" as UnitId, amount: 75, mythicAmount: 0 }],
}

let i18n: I18n
beforeAll(async () => {
  i18n = await createTestI18n("en")
})
beforeEach(() => {
  viewState.build = undefined
  localStorage.clear()
  tour.steps = undefined
  sync.isSyncing = false
  sync.syncDisabled = false
  sync.syncNow.mockReset()
  msal.loginRedirect.mockReset().mockResolvedValue(undefined)
  msal.authenticated = false
  compareState.current = { mode: "off" }
  teamsState.current = { status: "unavailable" }
  // The shared sign-in request reads the API scope when a button spreads it.
  vi.stubEnv("VITE_API_SCOPE", "api://test/access_as_user")
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function UnitPageProbe() {
  const location = useLocation()
  return (
    <p data-testid="unit-page">
      {location.pathname}|{JSON.stringify(readUnitOrigin(location.state))}
    </p>
  )
}

function SearchProbe() {
  return <p data-testid="location">{useLocation().search}</p>
}

function renderPage(width: number, entry = "/my-game/collection") {
  setViewportWidth(width)
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route
            path="/my-game/collection"
            element={
              <>
                <CollectionPage />
                <SearchProbe />
              </>
            }
          />
          <Route path="/library/*" element={<UnitPageProbe />} />
        </Routes>
      </MemoryRouter>
    </I18nextProvider>
  )
}

function openedUnit() {
  const [path, origin] = screen
    .getByTestId("unit-page")
    .textContent!.split("|", 2)
  return { path, origin: JSON.parse(origin!) as unknown }
}

function expectTourTargetsExist(form: "desktop" | "mobile") {
  const steps = tour.steps?.[form] ?? []
  expect(steps.length).toBeGreaterThan(0)
  for (const step of steps) {
    expect(
      document.querySelector(step.target as string),
      step.target as string
    ).not.toBeNull()
  }
}

describe.each([
  ["desktop", 1280],
  ["mobile", 420],
] as const)("CollectionPage on %s", (form, width) => {
  it("shows owned and greyed-out unowned units grouped by faction, with the summary", () => {
    ready(synced)
    renderPage(width)

    expect(screen.getByTestId("collection-summary")).toHaveTextContent(
      "1 of 4 units owned"
    )
    const groups = screen.getAllByTestId("collection-faction-group")
    expect(groups.map((group) => group.dataset.faction)).toEqual([
      "Ultramarines",
      "BlackLegion",
    ])
    const ultramarines = within(groups[0]!)
    expect(
      ultramarines.getByRole("heading", { name: "Ultramarines" })
    ).toBeVisible()
    expect(
      within(groups[0]!).getByTestId("collection-faction-owned")
    ).toHaveTextContent("1/3")
    expect(
      ultramarines
        .getAllByRole("link")
        .map((tile) => [shownName(tile), tile.dataset.state])
    ).toEqual([
      ["Titus", "owned"],
      // Nearest to unlock first: Calgar has a target, the Machine of War has none.
      ["Marneus Calgar", "unowned"],
      ["Galatian", "unowned"],
    ])
    expect(
      ultramarines.getByRole("link", { name: /^Marneus Calgar,/ })
    ).toHaveTextContent("75/400")
    expect(
      screen.queryByTestId("collection-sync-prompt")
    ).not.toBeInTheDocument()
  })

  it("points every tour step at an element on the page", () => {
    ready(synced)
    renderPage(width)

    expectTourTargetsExist(form)
    expect(tour.steps?.[form]?.map((step) => step.target)).toEqual([
      '[data-testid="collection-toolbar"]',
      '[data-testid="collection-view-switch"]',
      '[data-testid="collection-quick-filters"]',
      '[data-testid="collection-summary"]',
      '[data-testid="collection-faction-group"]',
      '[data-testid="collection-owned-tile"]',
      '[data-testid="collection-unowned-tile"]',
    ])
  })

  it("points the tour at Roster sections and rows in the Roster view", () => {
    ready(synced)
    renderPage(width, "/my-game/collection?view=roster")

    expectTourTargetsExist(form)
    expect(tour.steps?.[form]?.map((step) => step.target)).toEqual([
      '[data-testid="collection-toolbar"]',
      '[data-testid="collection-view-switch"]',
      '[data-testid="collection-quick-filters"]',
      '[data-testid="collection-summary"]',
      '[data-testid="collection-roster-section"]',
      '[data-testid="collection-owned-row"]',
      '[data-testid="collection-unowned-row"]',
    ])
  })

  it("leaves out the unowned tour step when the player owns every unit", () => {
    ready({
      ...synced,
      characters: ["ultraTitus", "ultraCalgar", "blackHaarken"].map(
        (unitId) => ({ ...titus, unitId: unitId as UnitId })
      ),
      mows: [
        {
          unitId: "ultraDreadnought",
          progressionIndex: "Epic:RedTwoStars",
          shards: 0,
          mythicShards: 0,
          abilities: [],
        } as unknown as PlayerDataChunkDto<"mows">[number],
      ],
    })
    renderPage(width)

    expect(screen.queryByTestId("collection-unowned-tile")).toBeNull()
    expectTourTargetsExist(form)
    expect(tour.steps?.[form]?.map((step) => step.target)).toEqual([
      '[data-testid="collection-toolbar"]',
      '[data-testid="collection-view-switch"]',
      '[data-testid="collection-quick-filters"]',
      '[data-testid="collection-summary"]',
      '[data-testid="collection-faction-group"]',
      '[data-testid="collection-owned-tile"]',
    ])
  })

  it("greys out every unit and asks an anonymous visitor to sign in", async () => {
    ready({ state: "anonymous" })
    renderPage(width)

    expect(screen.getByTestId("collection-sign-in-prompt")).toHaveTextContent(
      "Sign in to see your collection"
    )
    expect(screen.queryByTestId("collection-summary")).not.toBeInTheDocument()
    const tiles = screen.getAllByRole("link")
    expect(tiles).toHaveLength(4)
    expect(tiles.every((tile) => tile.dataset.state === "unowned")).toBe(true)
    expect(screen.queryByTestId("unit-tile-shards")).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("collection-faction-owned")
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId("collection-sign-in"))
    await waitFor(() => expect(msal.loginRedirect).toHaveBeenCalledTimes(1))

    // Without a roster the summary and owned-tile steps are left out.
    expectTourTargetsExist(form)
    expect(tour.steps?.[form]?.map((step) => step.target)).toEqual([
      '[data-testid="collection-toolbar"]',
      '[data-testid="collection-view-switch"]',
      '[data-testid="collection-quick-filters"]',
      '[data-testid="collection-faction-group"]',
      '[data-testid="collection-unowned-tile"]',
    ])
  })
})

describe("CollectionPage tile links", () => {
  it("links each tile to its unit's Library page", () => {
    ready(synced)
    renderPage(1280)

    expect(screen.getByRole("link", { name: /^Titus,/ })).toHaveAttribute(
      "href",
      "/library/characters/ultraTitus"
    )
    expect(
      screen.getByRole("link", { name: /^Marneus Calgar,/ })
    ).toHaveAttribute("href", "/library/characters/ultraCalgar")
    expect(screen.getByRole("link", { name: /^Galatian,/ })).toHaveAttribute(
      "href",
      "/library/machines-of-war/ultraDreadnought"
    )
  })

  it("opens a character with Collection's character order, without Machines of War", () => {
    ready(synced)
    renderPage(1280)

    fireEvent.click(screen.getByRole("link", { name: /^Marneus Calgar,/ }))

    expect(openedUnit()).toEqual({
      path: "/library/characters/ultraCalgar",
      origin: {
        kind: "collection",
        ids: ["ultraTitus", "ultraCalgar", "blackHaarken"],
      },
    })
  })

  it("opens a Machine of War with Collection's Machine of War order", () => {
    ready(synced)
    renderPage(1280)

    fireEvent.click(screen.getByRole("link", { name: /^Galatian,/ }))

    expect(openedUnit()).toEqual({
      path: "/library/machines-of-war/ultraDreadnought",
      origin: { kind: "collection", ids: ["ultraDreadnought"] },
    })
  })

  it.each([
    ["signed out", { state: "anonymous" } as CollectionRoster],
    [
      "not synced",
      {
        state: "signedIn",
        characters: undefined,
        mows: undefined,
        shards: undefined,
      } as CollectionRoster,
    ],
    ["roster read failure", { state: "error" } as CollectionRoster],
  ])("still links every greyed-out tile when %s", (_, roster) => {
    ready(roster)
    renderPage(1280)

    const links = screen.getAllByRole("link")
    expect(links).toHaveLength(4)
    fireEvent.click(screen.getByRole("link", { name: /^Haarken,/ }))
    expect(openedUnit().path).toBe("/library/characters/blackHaarken")
  })
})

describe("CollectionPage states", () => {
  it("offers the Sync with Tacticus action to a signed-in user who has not synced", () => {
    ready({
      state: "signedIn",
      characters: undefined,
      mows: undefined,
      shards: undefined,
    })
    renderPage(1280)

    const prompt = screen.getByTestId("collection-sync-prompt")
    expect(prompt).toHaveTextContent("Sync to see your collection")
    expect(prompt).toHaveTextContent("Never synced")
    fireEvent.click(
      within(prompt).getByRole("button", { name: "Sync with Tacticus" })
    )
    expect(sync.syncNow).toHaveBeenCalledTimes(1)
    expect(
      screen
        .getAllByRole("link")
        .every((tile) => tile.dataset.state === "unowned")
    ).toBe(true)
  })

  it("disables the sync action while a sync is running", () => {
    sync.isSyncing = true
    sync.syncDisabled = true
    ready({
      state: "signedIn",
      characters: undefined,
      mows: undefined,
      shards: undefined,
    })
    renderPage(1280)

    expect(screen.getByTestId("collection-sync")).toBeDisabled()
  })

  it("shows a loading state with no tiles or prompts", () => {
    viewState.current = { status: "loading" }
    renderPage(1280)

    expect(screen.getByTestId("collection-loading")).toHaveTextContent(
      "Loading your collection"
    )
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(
      screen
        .getByTestId("collection-loading")
        .querySelector("[aria-busy='true']")
    ).not.toBeNull()
    expect(
      screen.queryByTestId("collection-sign-in-prompt")
    ).not.toBeInTheDocument()
  })

  it("shows a retryable error when the catalog fails, never an empty list", () => {
    const retry = vi.fn()
    viewState.current = { status: "catalogError", retry }
    renderPage(1280)

    expect(screen.getByTestId("collection-catalog-error")).toHaveTextContent(
      "Units couldn't be loaded"
    )
    expect(screen.queryByTestId("collection-page")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it("keeps the greyed catalog with a retryable error when the roster fails", () => {
    ready({ state: "error" })
    renderPage(1280)

    const alert = screen.getByTestId("collection-roster-error")
    expect(alert).toHaveTextContent("Your roster couldn't be loaded")
    expect(
      screen.queryByTestId("collection-sync-prompt")
    ).not.toBeInTheDocument()
    expect(screen.getAllByRole("link")).toHaveLength(4)
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }))
    expect(
      viewState.current.status === "ready" && viewState.current.retry
    ).toHaveBeenCalledTimes(1)
  })
})

const factionsShown = () =>
  screen
    .queryAllByTestId("collection-faction-group")
    .map((group) => group.getAttribute("data-faction"))

describe("CollectionPage toolbar on desktop", () => {
  it("keeps search and Filters in the Find slot with the filters collapsed", () => {
    ready(synced)
    renderPage(1280)

    const toolbar = screen.getByRole("search", {
      name: "Search, sort and filter units",
    })
    expect(
      within(toolbar).getByRole("searchbox", { name: "Search units" })
    ).toBeInTheDocument()
    // Sort is a View control, beside the search row.
    expect(
      screen.getByRole("combobox", { name: "Sort: Rarity" })
    ).toBeInTheDocument()
    const filters = within(toolbar).getByRole("button", { name: "Filters" })
    expect(filters).toHaveAttribute("aria-expanded", "false")
    expect(
      screen.queryByRole("group", { name: "Filters" })
    ).not.toBeInTheDocument()

    fireEvent.click(filters)

    expect(filters).toHaveAttribute("aria-expanded", "true")
    const fields = screen.getByRole("group", { name: "Filters" })
    expect(within(fields).getByText("Alliance")).toBeInTheDocument()
    expect(within(fields).getByText("Unit type")).toBeInTheDocument()
  })

  it("applies a chosen sort and remembers it for the next visit", () => {
    ready(synced)
    renderPage(1280)

    const sort = screen.getByRole("combobox", { name: "Sort: Rarity" })
    sort.focus()
    fireEvent.keyDown(sort, { key: "Enter" })
    fireEvent.click(screen.getByRole("option", { name: "Rank" }))

    expect(
      screen.getByRole("combobox", { name: "Sort: Rank" })
    ).toBeInTheDocument()
    expect(readPreference(storedPreference("collection", "sort"))).toBe("rank")
  })

  it("offers the faction order only while grouped by faction, and remembers a picked one", () => {
    ready(synced)
    renderPage(1280)

    const order = screen.getByRole("combobox", {
      name: "Faction order: Release date",
    })
    order.focus()
    fireEvent.keyDown(order, { key: "Enter" })
    fireEvent.click(screen.getByRole("option", { name: "Faction power" }))

    expect(
      screen.getByRole("combobox", { name: "Faction order: Faction power" })
    ).toBeInTheDocument()
    expect(readPreference(storedPreference("collection", "factionOrder"))).toBe(
      "power"
    )

    const groupBy = screen.getByRole("radiogroup", { name: "Group by" })
    fireEvent.click(within(groupBy).getByRole("radio", { name: "None" }))
    expect(
      screen.queryByRole("combobox", { name: /^Faction order/ })
    ).not.toBeInTheDocument()
  })

  it("counts a standalone filter already set on the Filters button and opens the panel on demand", () => {
    ready(synced)
    renderPage(1280, "/my-game/collection?alliance=Imperial")

    const filters = screen.getByRole("button", { name: "Filters, 1 active" })
    expect(
      screen.queryByRole("group", { name: "Filters" })
    ).not.toBeInTheDocument()

    fireEvent.click(filters)

    const panel = screen.getByRole("dialog", { name: "Filters" })
    expect(within(panel).getByRole("group", { name: "Filters" })).toBeVisible()
  })

  it("clears only the panel's filters from the panel, keeping the search", () => {
    ready(synced)
    renderPage(1280, "/my-game/collection?q=ti&alliance=Imperial")

    fireEvent.click(screen.getByRole("button", { name: "Filters, 1 active" }))
    const panel = screen.getByRole("dialog", { name: "Filters" })
    fireEvent.click(
      within(panel).getByRole("button", { name: "Clear filters" })
    )
    fireEvent.click(within(panel).getByRole("button", { name: "Done" }))

    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument()
    expect(screen.getByRole("searchbox", { name: "Search units" })).toHaveValue(
      "ti"
    )
  })

  it("reports the active filters and clears them in one action, keeping the sort", () => {
    ready(synced)
    writePreference(storedPreference("collection", "quick"), "needToLevel")
    renderPage(1280, "/my-game/collection?q=ti&alliance=Imperial&sort=rank")

    expect(
      screen.getByRole("button", { name: "Filters, 1 active" })
    ).toBeInTheDocument()
    expect(screen.getAllByRole("link")).toHaveLength(1)

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))

    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Clear filters" })
    ).not.toBeInTheDocument()
    expect(screen.getByRole("searchbox", { name: "Search units" })).toHaveValue(
      ""
    )
    expect(
      screen.getByRole("combobox", { name: "Sort: Rank" })
    ).toBeInTheDocument()
    expect(screen.getAllByRole("link")).toHaveLength(4)
    expect(screen.getByTestId("collection-summary")).toHaveTextContent(
      "1 of 4 units owned"
    )
  })

  it("counts only matching units and hides factions without a match", () => {
    ready(synced)
    renderPage(1280, "/my-game/collection?alliance=Imperial")

    expect(screen.getByTestId("collection-summary")).toHaveTextContent(
      "1 of 3 matching units owned"
    )
    expect(factionsShown()).toEqual(["Ultramarines"])
  })

  it("narrows the list once the user pauses typing a name", async () => {
    ready(synced)
    renderPage(1280)

    const search = screen.getByRole("searchbox", { name: "Search units" })
    fireEvent.change(search, { target: { value: "HAAR" } })

    // The text shows at once; the list follows when typing pauses.
    expect(search).toHaveValue("HAAR")
    expect(screen.getAllByRole("link")).toHaveLength(4)
    await waitFor(() => expect(screen.getAllByRole("link")).toHaveLength(1))
    expect(factionsShown()).toEqual(["BlackLegion"])
    expect(search).toHaveValue("HAAR")

    // Clear filters, a change from outside the box, replaces the typed text.
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(search).toHaveValue("")
    expect(screen.getAllByRole("link")).toHaveLength(4)
  })

  it("shows an empty state with Clear filters instead of a blank page", () => {
    ready(synced)
    renderPage(1280, "/my-game/collection?q=zzz")

    const empty = screen.getByTestId("collection-empty")
    expect(empty).toHaveTextContent("No unit matches these filters")
    expect(screen.queryByTestId("collection-summary")).not.toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()

    fireEvent.click(
      within(empty).getByRole("button", { name: "Clear filters" })
    )

    expect(screen.getAllByRole("link")).toHaveLength(4)
  })

  it("selects one quick filter at a time and clears it when selected again", () => {
    ready(synced)
    renderPage(1280)

    const quick = screen.getByRole("radiogroup", { name: "Quick filters" })
    const needToLevel = within(quick).getByRole("radio", {
      name: "Need to level",
    })
    fireEvent.click(within(quick).getByRole("radio", { name: "Can ascend" }))
    fireEvent.click(needToLevel)

    expect(needToLevel).toHaveAttribute("aria-checked", "true")
    expect(
      within(quick).getByRole("radio", { name: "Can ascend" })
    ).toHaveAttribute("aria-checked", "false")
    expect(screen.getAllByRole("link")).toHaveLength(1)

    fireEvent.click(needToLevel)

    expect(needToLevel).toHaveAttribute("aria-checked", "false")
    expect(screen.getAllByRole("link")).toHaveLength(4)
  })

  it("remembers the quick filter on this device, not in the URL", () => {
    ready(synced)
    const first = renderPage(1280)

    fireEvent.click(
      within(
        screen.getByRole("radiogroup", { name: "Quick filters" })
      ).getByRole("radio", { name: "Need to level" })
    )

    expect(screen.getByTestId("location")).toHaveTextContent("")
    expect(readPreference(storedPreference("collection", "quick"))).toBe(
      "needToLevel"
    )

    first.unmount()
    renderPage(1280)

    expect(
      within(
        screen.getByRole("radiogroup", { name: "Quick filters" })
      ).getByRole("radio", { name: "Need to level" })
    ).toHaveAttribute("aria-checked", "true")
    expect(screen.getAllByRole("link")).toHaveLength(1)

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))

    expect(readPreference(storedPreference("collection", "quick"))).toBe("")
    expect(screen.getAllByRole("link")).toHaveLength(4)
  })

  it("disables the roster-dependent controls without a roster and says why", () => {
    ready({ state: "anonymous" })
    writePreference(storedPreference("collection", "quick"), "canAscend")
    renderPage(1280, "/my-game/collection?alliance=Imperial")

    const quick = screen.getByRole("radiogroup", { name: "Quick filters" })
    for (const chip of within(quick).getAllByRole("radio")) {
      expect(chip).toBeDisabled()
      expect(chip).toHaveAccessibleDescription(
        "Quick filters need a synced roster."
      )
    }
    // The alliance applies; the remembered quick filter does not.
    expect(factionsShown()).toEqual(["Ultramarines"])
    expect(screen.getAllByRole("link")).toHaveLength(3)
    expect(
      within(quick).getByRole("radio", { name: "Can ascend" })
    ).toHaveAttribute("aria-checked", "false")
    expect(
      screen.getByRole("button", { name: "Filters, 1 active" })
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Filters, 1 active" }))
    const fields = screen.getByRole("group", { name: "Filters" })
    expect(
      within(fields).getByRole("group", { name: "Rank range" })
    ).toHaveAccessibleDescription(
      "Rank, stars and ability level filters need a synced roster."
    )
    expect(
      within(fields).getByRole("combobox", { name: "Lowest rank" })
    ).toBeDisabled()
  })

  it("explains a quick filter that needs the synced inventory", () => {
    ready(
      synced,
      quickFilters("available", {
        readyToRankUp: "needsInventory",
        blueStarReady: "failed",
      })
    )
    renderPage(1280)

    const quick = screen.getByRole("radiogroup", { name: "Quick filters" })
    expect(
      within(quick).getByRole("radio", { name: "Ready to rank up" })
    ).toHaveAccessibleDescription(
      "Ready to rank up: needs your synced inventory."
    )
    expect(
      within(quick).getByRole("radio", { name: "Blue star ready" })
    ).toHaveAccessibleDescription(
      "Blue star ready: its game data couldn't be loaded."
    )
    expect(
      within(quick).getByRole("radio", { name: "Can ascend" })
    ).toBeEnabled()

    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(
      viewState.current.status === "ready" && viewState.current.retry
    ).toHaveBeenCalledOnce()
  })

  it("keeps a chip disabled while its data is still loading", () => {
    ready(synced, quickFilters("available", { canAscend: "loading" }))
    renderPage(1280)

    const quick = screen.getByRole("radiogroup", { name: "Quick filters" })
    expect(
      within(quick).getByRole("radio", { name: "Can ascend" })
    ).toBeDisabled()
    expect(
      within(quick).getByRole("radio", { name: "Need to level" })
    ).toBeEnabled()
    expect(
      screen.queryByRole("button", { name: "Try again" })
    ).not.toBeInTheDocument()
  })

  it("applies a combat filter signed out, leaving out Machines of War", () => {
    ready({ state: "anonymous" })
    renderPage(1280, "/my-game/collection?trait=Psyker")

    expect(screen.getAllByRole("link")).toHaveLength(1)
    expect(factionsShown()).toEqual(["BlackLegion"])
    expect(
      screen.getByRole("button", { name: "Filters, 1 active" })
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Filters, 1 active" }))
    expect(
      screen.getByRole("region", { name: "Traits and more · 1" })
    ).toBeInTheDocument()
  })

  it("shows no toolbar while loading or after a catalog failure", () => {
    viewState.current = { status: "loading" }
    const { unmount } = renderPage(1280)
    expect(screen.queryByRole("search")).not.toBeInTheDocument()
    unmount()

    viewState.current = { status: "catalogError", retry: vi.fn() }
    renderPage(1280)
    expect(screen.queryByRole("search")).not.toBeInTheDocument()
  })
})

describe("CollectionPage toolbar on mobile", () => {
  it("stacks the toolbar and opens the filters in a sheet", () => {
    ready(synced)
    renderPage(420)

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Filters" }))

    const sheet = screen.getByRole("dialog", { name: "Filters" })
    expect(within(sheet).getByText("Alliance")).toBeInTheDocument()

    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }))

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("narrows the list by a rarity set in the sheet", () => {
    ready(synced)
    renderPage(420)

    fireEvent.click(screen.getByRole("button", { name: "Filters" }))
    const sheet = screen.getByRole("dialog", { name: "Filters" })
    fireEvent.click(within(sheet).getByRole("combobox", { name: "Rarity" }))
    fireEvent.click(screen.getByRole("option", { name: /Legendary/ }))
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }))

    // Titus is owned at Legendary; Calgar is unowned but starts Legendary.
    expect(screen.getAllByRole("link")).toHaveLength(2)
    expect(
      screen.getByRole("button", { name: "Filters, 1 active" })
    ).toBeInTheDocument()
  })
})

const team = (id: string, name: string, characterIds: string[]) =>
  ({ id, name, characterIds, mowIds: [] }) as unknown as Team

describe("CollectionPage Teams filter", () => {
  beforeEach(() => {
    msal.authenticated = true
    teamsState.current = {
      status: "ready",
      teams: [
        team("raid", "Lavistodes", ["ultraTitus", "blackHaarken"]),
        team("arena", "Arena", ["ultraCalgar"]),
      ],
    }
  })

  it("lists only the units of the picked teams and counts the filter once", () => {
    ready(synced)
    renderPage(1280)

    fireEvent.click(screen.getByRole("button", { name: "Filters" }))
    const panel = screen.getByRole("dialog", { name: "Filters" })
    fireEvent.click(within(panel).getByRole("combobox", { name: "Team" }))
    fireEvent.click(screen.getByRole("option", { name: "Lavistodes" }))
    fireEvent.click(screen.getByRole("option", { name: "Arena" }))
    fireEvent.click(within(panel).getByRole("button", { name: "Done" }))

    expect(screen.getAllByRole("link")).toHaveLength(3)
    expect(
      screen.getByRole("button", { name: "Filters, 1 active" })
    ).toBeInTheDocument()
    expect(screen.getByTestId("location")).toHaveTextContent(
      "?team=raid%2Carena"
    )
  })

  it("reads a team from a link and clears it with Clear filters", () => {
    ready(synced)
    renderPage(1280, "/my-game/collection?team=arena")

    expect(screen.getAllByRole("link")).toHaveLength(1)
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(screen.getAllByRole("link")).toHaveLength(4)
  })

  it("keeps a team link while signed out (sign-in may still be starting) without applying it", () => {
    teamsState.current = { status: "unavailable" }
    ready(synced)
    renderPage(1280, "/my-game/collection?team=arena")

    expect(screen.getAllByRole("link")).toHaveLength(4)
    expect(screen.getByTestId("location")).toHaveTextContent("?team=arena")
  })

  it("leaves the Team filter out for a player without teams", () => {
    teamsState.current = { status: "ready", teams: [] }
    ready(synced)
    renderPage(1280)

    fireEvent.click(screen.getByRole("button", { name: "Filters" }))
    const panel = screen.getByRole("dialog", { name: "Filters" })
    expect(
      within(panel).queryByRole("combobox", { name: "Team" })
    ).not.toBeInTheDocument()
  })
})

describe("CollectionPage snapshots and compare", () => {
  it("tells a guest to sign in instead of offering Compare and Take snapshot", () => {
    ready({ state: "anonymous" })
    renderPage(1280, "/my-game/collection?compare=abc&to=current")

    expect(screen.getByTestId("snapshots-sign-in-prompt")).toBeInTheDocument()
    expect(screen.queryByTestId("compare-toggle")).not.toBeInTheDocument()
    expect(screen.queryByTestId("take-snapshot")).not.toBeInTheDocument()
    expect(screen.queryByTestId("compare-section")).not.toBeInTheDocument()
  })

  it("keeps snapshots in one toolbar menu, disables Take snapshot at the limit and tours it after the quick filters", () => {
    msal.authenticated = true
    ready(synced)
    renderPage(1280)

    const menu = screen.getByTestId("snapshot-actions")
    expect(
      within(screen.getByTestId("collection-toolbar")).getByTestId(
        "snapshot-actions"
      )
    ).toBe(menu)
    openMenu(menu)
    expect(screen.getByTestId("take-snapshot")).toHaveAttribute(
      "aria-disabled",
      "true"
    )
    expect(screen.getByTestId("take-snapshot-limit")).toBeInTheDocument()
    expect(screen.getByTestId("manage-snapshots")).toHaveTextContent("20/20")
    expect(tour.steps?.desktop.slice(0, 5).map((step) => step.target)).toEqual([
      '[data-testid="collection-toolbar"]',
      '[data-testid="collection-view-switch"]',
      '[data-testid="collection-quick-filters"]',
      '[data-testid="collection-select-toggle"]',
      '[data-testid="snapshot-actions"]',
    ])
  })

  it("ends the Find slot with Export collection, which opens Export data with only Collection", async () => {
    msal.authenticated = true
    ready(synced)
    renderPage(1280)

    const button = within(screen.getByTestId("collection-toolbar")).getByRole(
      "button",
      { name: "Export collection" }
    )
    expect(
      screen.getByTestId("snapshot-actions").compareDocumentPosition(button) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    fireEvent.click(button)

    const dialog = await screen.findByTestId("export-data-dialog-stub")
    expect(dialog).toHaveTextContent("collection")
    expect(dialog).toHaveAttribute("data-source", "collection")
  })

  it.each([
    ["a signed-out visitor", { state: "anonymous" } as CollectionRoster],
    [
      "a player whose roster has not synced",
      {
        state: "signedIn",
        characters: undefined,
        mows: undefined,
        shards: undefined,
      } as CollectionRoster,
    ],
  ])("shows no Export collection button to %s", (_, roster) => {
    msal.authenticated = roster.state !== "anonymous"
    ready(roster)
    renderPage(1280)

    expect(
      screen.queryByRole("button", { name: "Export collection" })
    ).not.toBeInTheDocument()
  })

  it("turns compare mode on with compare=latest from the Snapshots menu", () => {
    msal.authenticated = true
    ready(synced)
    renderPage(1280)

    openMenu(screen.getByTestId("snapshot-actions"))
    fireEvent.click(screen.getByTestId("compare-toggle"))
    expect(screen.getByTestId("location")).toHaveTextContent("compare=latest")
  })

  it("shows the empty state in place of the faction cards when no source exists", () => {
    msal.authenticated = true
    compareState.current = {
      mode: "empty",
      sources: {
        sources: [],
        personal: {
          limit: 20,
          count: 0,
          autoLimit: 12,
          autoCount: 0,
          items: [],
        },
        plans: [],
        eventNames: new Map(),
      },
    }
    ready(synced)
    renderPage(1280, "/my-game/collection?compare=latest")

    expect(screen.getByTestId("compare-empty")).toBeInTheDocument()
    expect(
      screen.queryByTestId("collection-faction-group")
    ).not.toBeInTheDocument()
  })

  it("lists changed units by power gain with their chips", async () => {
    msal.authenticated = true
    const diff = (unitId: string, delta: number) => ({
      unitId,
      kind: "character" as const,
      unlocked: false,
      changed: delta !== 0,
      progression: null,
      rank:
        delta === 0 ? null : { from: "Gold1" as const, to: "Gold2" as const },
      upgrades: null,
      xpLevel: null,
      xpGained: null,
      shards: null,
      mythicShards: null,
      abilities: [],
      equipment: [],
      power: { from: 1000, to: 1000 + delta, delta },
    })
    const snapshot = {
      kind: "snapshot" as const,
      id: "s1",
      name: "Before LE",
      source: "manual" as const,
      takenAt: "2026-10-01T00:00:00Z",
    }
    compareState.current = {
      mode: "ready",
      sources: {
        sources: [snapshot],
        personal: {
          limit: 20,
          count: 1,
          autoLimit: 12,
          autoCount: 0,
          items: [],
        },
        plans: [],
        eventNames: new Map(),
      },
      from: snapshot,
      to: null,
      diffs: new Map([["ultraTitus", diff("ultraTitus", 4650)]]),
      teamUnitIds: null,
    }
    ready(synced)
    renderPage(1280, "/my-game/collection?compare=latest")

    const tiles = screen.getAllByTestId("compare-tile")
    expect(tiles.map((tile) => tile.dataset.unit)).toEqual(["ultraTitus"])
    expect(within(tiles[0]!).getByTestId("compare-chips")).toHaveTextContent(
      "Gold I → Gold II"
    )
    expect(screen.getByTestId("compare-summary")).toBeInTheDocument()
    expect(
      screen.queryByTestId("collection-faction-group")
    ).not.toBeInTheDocument()

    cleanup()
    renderPage(420, "/my-game/collection?compare=latest")
    // On mobile the options button names both rosters and sits right below the Compare switch.
    const options = screen.getByTestId("compare-options")
    expect(options).toHaveTextContent("Before LE")
    expect(options).toHaveTextContent("→ Current roster")
    expect(
      screen.getByTestId("snapshot-actions").compareDocumentPosition(options) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(
      screen
        .getByTestId("collection-toolbar")
        .compareDocumentPosition(screen.getByTestId("snapshot-actions")) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    // The options come before the comparison's summary, on the page and in the tour.
    expect(
      options.compareDocumentPosition(screen.getByTestId("compare-summary")) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    const mobileTargets = tour.steps?.mobile?.map((step) => step.target) ?? []
    const optionsStep = mobileTargets.indexOf('[data-testid="compare-options"]')
    expect(optionsStep).toBeGreaterThan(-1)
    expect(mobileTargets[optionsStep + 1]).toBe(
      '[data-testid="compare-summary"]'
    )
    // The options sheet closes from a Done button at its bottom.
    fireEvent.click(options)
    const close = await screen.findByTestId("compare-options-close")
    expect(close).toHaveAccessibleName("Done")
    fireEvent.click(close)
    await waitFor(() =>
      expect(
        screen.queryByTestId("compare-options-sheet")
      ).not.toBeInTheDocument()
    )
    // Focus goes back to the opener.
    await waitFor(() => expect(options).toHaveFocus())
  })
})

const rosterSections = () =>
  screen
    .queryAllByTestId("collection-roster-section")
    .map((section) => section.getAttribute("data-faction"))
const tierSections = (testId: string) =>
  screen.queryAllByTestId(testId).map((section) => ({
    tier: section.getAttribute("data-tier"),
    name: section.getAttribute("aria-label"),
    count: within(section).getByTestId("collection-tier-count").textContent,
  }))
const listedNames = () =>
  [
    ...document.querySelectorAll<HTMLElement>(
      '[data-testid^="collection-owned-"],[data-testid^="collection-unowned-"]'
    ),
  ].map((unit) => shownName(unit))

describe("CollectionPage when Owned only hides every match", () => {
  it("keeps the summary and offers to show unowned units, not to clear filters", () => {
    ready({ ...synced, characters: [] })
    renderPage(1280, "/my-game/collection?owned=owned")

    expect(screen.queryByTestId("collection-empty")).not.toBeInTheDocument()
    expect(screen.getByTestId("collection-summary")).toHaveTextContent(
      "0 of 4 units owned"
    )
    const hidden = screen.getByTestId("collection-all-hidden")
    expect(hidden).toHaveTextContent("Owned only is hiding all of these units.")
    expect(
      screen.queryByRole("button", { name: "Clear filters" })
    ).not.toBeInTheDocument()

    fireEvent.click(
      within(hidden).getByRole("button", { name: "Show unowned units" })
    )

    expect(listedNames()).toHaveLength(4)
    expect(screen.getByRole("button", { name: "Owned only" })).toHaveAttribute(
      "aria-pressed",
      "false"
    )
  })

  it("also offers Clear filters when a filter is set", () => {
    ready(synced)
    renderPage(1280, "/my-game/collection?owned=owned&q=calgar")

    const hidden = screen.getByTestId("collection-all-hidden")
    fireEvent.click(
      within(hidden).getByRole("button", { name: "Clear filters" })
    )

    expect(listedNames()).toEqual(["Titus"])
    expect(screen.getByRole("button", { name: "Owned only" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
  })

  it("keeps the no-match state when the filters match nothing at all", () => {
    ready(synced)
    renderPage(1280, "/my-game/collection?owned=owned&q=zzz")

    expect(screen.getByTestId("collection-empty")).toBeInTheDocument()
    expect(
      screen.queryByTestId("collection-all-hidden")
    ).not.toBeInTheDocument()
  })
})

describe("CollectionPage view switch and Roster on desktop", () => {
  it("switches to Roster with the same units, order and filters", () => {
    ready(synced)
    renderPage(1280, "/my-game/collection?alliance=Imperial&sort=rank")
    const cardsOrder = listedNames()

    const views = screen.getByRole("radiogroup", { name: "Layout" })
    expect(within(views).getByRole("radio", { name: "Cards" })).toHaveAttribute(
      "aria-checked",
      "true"
    )
    fireEvent.click(within(views).getByRole("radio", { name: "Roster" }))

    expect(
      within(views).getByRole("radio", { name: "Roster" })
    ).toHaveAttribute("aria-checked", "true")
    expect(
      screen.queryByTestId("collection-faction-group")
    ).not.toBeInTheDocument()
    expect(rosterSections()).toEqual(["Ultramarines"])
    expect(listedNames()).toEqual(cardsOrder)
    expect(
      screen.getByRole("button", { name: "Filters, 1 active" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("combobox", { name: "Sort: Rank" })
    ).toBeInTheDocument()
    expect(screen.getByTestId("collection-faction-owned")).toHaveTextContent(
      "1/3"
    )
    expect(readPreference(storedPreference("collection", "view"))).toBe(
      "roster"
    )
  })

  it("keeps the Roster view when filters are cleared", () => {
    ready(synced)
    writePreference(storedPreference("collection", "quick"), "needToLevel")
    renderPage(1280, "/my-game/collection?q=ti&view=roster")

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))

    expect(rosterSections()).toEqual(["Ultramarines", "BlackLegion"])
    expect(
      screen.getByRole("radio", { name: "Roster", checked: true })
    ).toBeInTheDocument()
  })

  it("links each row to its Library page with Collection's order", () => {
    ready(synced)
    renderPage(1280, "/my-game/collection?view=roster")

    const calgar = screen.getByRole("link", { name: /^Marneus Calgar,/ })
    expect(calgar).toHaveAttribute("data-testid", "collection-unowned-row")
    expect(calgar).toHaveTextContent("75/400")
    fireEvent.click(calgar)

    expect(openedUnit()).toEqual({
      path: "/library/characters/ultraCalgar",
      origin: {
        kind: "collection",
        ids: ["ultraTitus", "ultraCalgar", "blackHaarken"],
      },
    })
  })

  it("shows greyed rows under the sign-in prompt when signed out", () => {
    ready({ state: "anonymous" })
    renderPage(1280, "/my-game/collection?view=roster")

    expect(screen.getByTestId("collection-sign-in-prompt")).toBeInTheDocument()
    const rows = screen.getAllByTestId("collection-unowned-row")
    expect(rows).toHaveLength(4)
    expect(screen.getAllByTestId("unit-tile-starts")).toHaveLength(3)
  })

  it("shows the empty state in Roster when nothing matches", () => {
    ready(synced)
    renderPage(1280, "/my-game/collection?view=roster&q=zzz")

    expect(screen.getByTestId("collection-empty")).toBeInTheDocument()
    expect(rosterSections()).toEqual([])
  })
})

describe("CollectionPage Owned only chip", () => {
  it("hides unowned units as a display setting, not a filter", () => {
    ready(synced)
    renderPage(1280)

    const toggle = screen.getByRole("button", { name: "Owned only" })
    expect(toggle).toHaveAttribute("aria-pressed", "false")
    fireEvent.click(toggle)

    expect(toggle).toHaveAttribute("aria-pressed", "true")
    expect(listedNames()).toEqual(["Titus"])
    expect(factionsShown()).toEqual(["Ultramarines"])
    // The counts keep the hidden units, and nothing counts as a filter.
    expect(screen.getByTestId("collection-summary")).toHaveTextContent(
      "1 of 4 units owned"
    )
    expect(screen.getByTestId("collection-faction-owned")).toHaveTextContent(
      "1/3"
    )
    expect(
      screen.queryByRole("button", { name: "Clear filters" })
    ).not.toBeInTheDocument()
    // The chip is the only ownership control: the Filters panel has none.
    fireEvent.click(screen.getByRole("button", { name: "Filters" }))
    expect(screen.queryByLabelText("Ownership")).not.toBeInTheDocument()
  })

  it("keeps unowned units hidden when other filters are cleared", () => {
    ready(synced)
    renderPage(1280, "/my-game/collection?owned=owned&alliance=Imperial")

    expect(
      screen.getByRole("button", { name: "Filters, 1 active" })
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))

    expect(screen.getByRole("button", { name: "Owned only" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
    expect(listedNames()).toEqual(["Titus"])
  })

  it("ignores the removed Not owned value in an old link, and reads Owned only from a link", () => {
    ready(synced)
    const { unmount } = renderPage(1280, "/my-game/collection?owned=unowned")
    expect(screen.getByRole("button", { name: "Owned only" })).toHaveAttribute(
      "aria-pressed",
      "false"
    )
    expect(listedNames()).toHaveLength(4)
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument()
    unmount()

    renderPage(1280, "/my-game/collection?owned=owned")
    expect(screen.getByRole("button", { name: "Owned only" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
    expect(listedNames()).toEqual(["Titus"])
  })

  it("is disabled and explained without a roster", () => {
    ready({ state: "anonymous" })
    renderPage(1280)

    const toggle = screen.getByRole("button", { name: "Owned only" })
    expect(toggle).toHaveAttribute("aria-disabled", "true")
    expect(toggle).toHaveAttribute("aria-pressed", "false")
    expect(toggle).toHaveAccessibleDescription(
      "Hiding unowned units needs a synced roster."
    )
    expect(listedNames()).toHaveLength(4)
  })
})

describe("CollectionPage view switch and Roster on mobile", () => {
  it("offers Layout in the View sheet and leads the chip row with Owned only", () => {
    ready(synced)
    renderPage(420)

    expect(screen.queryByRole("radio", { name: "Cards" })).toBeNull()
    expect(
      within(screen.getByTestId("collection-quick-filters")).getByRole(
        "button",
        { name: "Owned only" }
      )
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "View" }))

    expect(screen.getByRole("radio", { name: "Cards" })).toBeChecked()
    fireEvent.click(screen.getByRole("radio", { name: "Roster" }))

    expect(screen.getByRole("radio", { name: "Roster" })).toBeChecked()
    expect(rosterSections()).toEqual(["Ultramarines", "BlackLegion"])
  })

  it("closes an expanded row that leaves the list, so it does not come back open", async () => {
    ready(synced)
    renderPage(420, "/my-game/collection?view=roster")

    fireEvent.click(screen.getByRole("button", { name: /^Titus,/ }))
    expect(screen.getByRole("button", { name: /^Titus,/ })).toHaveAttribute(
      "aria-expanded",
      "true"
    )

    fireEvent.change(screen.getByRole("searchbox", { name: "Search units" }), {
      target: { value: "calgar" },
    })
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /^Titus,/ })
      ).not.toBeInTheDocument()
    )
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))

    expect(screen.getByRole("button", { name: /^Titus,/ })).toHaveAttribute(
      "aria-expanded",
      "false"
    )
  })

  it("expands one row at a time and opens the unit from the expanded row", () => {
    ready(synced)
    renderPage(420, "/my-game/collection?view=roster")

    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    const titusRow = screen.getByRole("button", { name: /^Titus,/ })
    const calgarRow = screen.getByRole("button", { name: /^Marneus Calgar,/ })

    fireEvent.click(titusRow)
    expect(titusRow).toHaveAttribute("aria-expanded", "true")
    fireEvent.click(calgarRow)
    expect(calgarRow).toHaveAttribute("aria-expanded", "true")
    expect(titusRow).toHaveAttribute("aria-expanded", "false")

    fireEvent.click(screen.getByRole("link", { name: "Open Marneus Calgar" }))
    expect(openedUnit()).toEqual({
      path: "/library/characters/ultraCalgar",
      origin: {
        kind: "collection",
        ids: ["ultraTitus", "ultraCalgar", "blackHaarken"],
      },
    })
  })
})

describe("CollectionPage faction grouping", () => {
  // Haarken (Black Legion) outranks Titus, so the ungrouped order differs from the grouped one.
  const haarkenAhead: CollectionRoster = {
    ...synced,
    characters: [
      titus,
      {
        ...titus,
        unitId: "blackHaarken" as UnitId,
        progressionIndex: "Mythic:OneBlueStar",
        rank: "Adamantine1",
      } as PlayerCharacter,
    ],
  }

  it("lists every unit across factions in sort order with Group by None", () => {
    ready(haarkenAhead)
    renderPage(1280)

    expect(factionsShown()).toEqual(["Ultramarines", "BlackLegion"])
    const groupBy = screen.getByRole("radiogroup", { name: "Group by" })
    expect(
      within(groupBy).getByRole("radio", { name: "Faction" })
    ).toBeChecked()

    fireEvent.click(within(groupBy).getByRole("radio", { name: "None" }))

    expect(within(groupBy).getByRole("radio", { name: "None" })).toBeChecked()
    expect(factionsShown()).toEqual([])
    expect(screen.getByTestId("collection-ungrouped")).toBeInTheDocument()
    expect(listedNames()).toEqual([
      "Haarken",
      "Titus",
      "Marneus Calgar",
      "Galatian",
    ])
    expect(
      screen.getByRole("link", { name: /^Haarken, Black Legion,/ })
    ).toBeInTheDocument()
    expect(screen.getAllByTestId("unit-tile-faction")).toHaveLength(4)
    // A setting, not a filter: the summary and the filter count are unchanged.
    expect(screen.getByTestId("collection-summary")).toHaveTextContent(
      "2 of 4 units owned"
    )
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument()
    expect(readPreference(storedPreference("collection", "group"))).toBe("none")
  })

  it("opens a unit with the ungrouped order", () => {
    ready(haarkenAhead)
    renderPage(1280, "/my-game/collection?group=none")

    fireEvent.click(screen.getByRole("link", { name: /^Titus,/ }))

    expect(openedUnit()).toEqual({
      path: "/library/characters/ultraTitus",
      origin: {
        kind: "collection",
        ids: ["blackHaarken", "ultraTitus", "ultraCalgar"],
      },
    })
  })

  it("lists Roster rows ungrouped and keeps the setting through Clear filters", () => {
    ready(synced)
    renderPage(
      1280,
      "/my-game/collection?group=none&view=roster&alliance=Imperial"
    )

    expect(rosterSections()).toEqual([])
    expect(listedNames()).toEqual(["Titus", "Marneus Calgar", "Galatian"])
    expect(screen.getAllByTestId("unit-row-faction")).toHaveLength(3)

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))

    expect(listedNames()).toHaveLength(4)
    expect(rosterSections()).toEqual([])
    expect(screen.getByRole("radio", { name: "None" })).toBeChecked()
  })

  it("lists the greyed catalog ungrouped when signed out", () => {
    ready({ state: "anonymous" })
    renderPage(1280, "/my-game/collection?group=none")

    expect(screen.getByTestId("collection-sign-in-prompt")).toBeInTheDocument()
    expect(screen.getAllByTestId("collection-unowned-tile")).toHaveLength(4)
    expect(factionsShown()).toEqual([])
  })

  it("splits the list into rarity tiers, then Locked, with Group by Tier", () => {
    ready(haarkenAhead)
    renderPage(1280)

    const groupBy = screen.getByRole("radiogroup", { name: "Group by" })
    fireEvent.click(within(groupBy).getByRole("radio", { name: "Tier" }))

    expect(within(groupBy).getByRole("radio", { name: "Tier" })).toBeChecked()
    expect(factionsShown()).toEqual([])
    expect(tierSections("collection-tier-group")).toEqual([
      { tier: "rarity:Mythic", name: "Mythic", count: "1" },
      { tier: "rarity:Legendary", name: "Legendary", count: "1" },
      { tier: "locked", name: "Locked", count: "2" },
    ])
    expect(listedNames()).toEqual([
      "Haarken",
      "Titus",
      "Marneus Calgar",
      "Galatian",
    ])
    expect(screen.getAllByTestId("unit-tile-faction")).toHaveLength(4)
    expect(screen.getByTestId("location")).toHaveTextContent("group=tier")
  })

  it("names Rank tiers by their rank range in the Roster view and opens units in that order", () => {
    ready(haarkenAhead)
    renderPage(1280, "/my-game/collection?group=tier&sort=rank&view=roster")

    expect(tierSections("collection-roster-tier")).toEqual([
      {
        tier: "rarity:Mythic",
        name: "Adamantine I – Adamantine II, Mythic",
        count: "1",
      },
      { tier: "rarity:Epic", name: "Silver II – Gold I, Epic", count: "1" },
      { tier: "locked", name: "Locked", count: "2" },
    ])
    expect(
      screen.getByRole("region", { name: "Silver II – Gold I, Epic" })
    ).toHaveTextContent("Titus")

    fireEvent.click(screen.getByRole("link", { name: /^Titus,/ }))

    expect(openedUnit()).toEqual({
      path: "/library/characters/ultraTitus",
      origin: {
        kind: "collection",
        ids: ["blackHaarken", "ultraTitus", "ultraCalgar"],
      },
    })
  })

  it("lists units as with None under Shards and blocks Tier with the reason", async () => {
    ready(haarkenAhead)
    renderPage(1280, "/my-game/collection?group=tier&sort=shards")

    const groupBy = screen.getByRole("radiogroup", { name: "Group by" })
    const tier = within(groupBy).getByRole("radio", { name: "Tier" })
    expect(tier).toHaveAttribute("aria-disabled", "true")
    expect(within(groupBy).getByRole("radio", { name: "None" })).toBeChecked()
    expect(screen.queryAllByTestId("collection-tier-group")).toHaveLength(0)
    expect(screen.getByTestId("collection-ungrouped")).toBeInTheDocument()

    await userEvent.hover(tier)
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Tiers follow the Rarity, Rank and Abilities sorts."
    )
    // The Tier choice is kept while blocked, so a sort with tiers brings the sections back.
    expect(screen.getByTestId("location")).toHaveTextContent("group=tier")

    const sort = screen.getByRole("combobox", { name: "Sort: Shards" })
    sort.focus()
    fireEvent.keyDown(sort, { key: "Enter" })
    fireEvent.click(screen.getByRole("option", { name: "Rank" }))

    expect(within(groupBy).getByRole("radio", { name: "Tier" })).toBeChecked()
    expect(
      screen
        .getAllByTestId("collection-tier-group")
        .map((section) => section.getAttribute("data-tier"))
    ).toEqual(["rarity:Mythic", "rarity:Epic", "locked"])
  })

  it.each([
    ["desktop", 1280],
    ["mobile", 420],
  ] as const)("leaves the faction tour step out on %s", (form, width) => {
    ready(synced)
    renderPage(width, "/my-game/collection?group=none")

    expectTourTargetsExist(form)
    expect(tour.steps?.[form]?.map((step) => step.target)).toEqual([
      '[data-testid="collection-toolbar"]',
      '[data-testid="collection-view-switch"]',
      '[data-testid="collection-quick-filters"]',
      '[data-testid="collection-summary"]',
      '[data-testid="collection-owned-tile"]',
      '[data-testid="collection-unowned-tile"]',
    ])
  })

  it("offers Layout, Group by and Sort together in the mobile View sheet", () => {
    ready(synced)
    renderPage(420)

    fireEvent.click(screen.getByTestId("collection-view-switch"))

    const sheet = screen.getByRole("dialog", { name: "View options" })
    expect(
      within(sheet).getByRole("radiogroup", { name: "Layout" })
    ).toBeInTheDocument()
    expect(
      within(sheet).getByRole("radiogroup", { name: "Group by" })
    ).toBeInTheDocument()
    expect(
      within(sheet).getByRole("combobox", { name: "Sort: Rarity" })
    ).toBeInTheDocument()
  })
})

describe("CollectionPage select mode", () => {
  it("is offered beside the summary only when signed in", () => {
    ready(synced)
    renderPage(1280)
    expect(
      screen.queryByTestId("collection-select-toggle")
    ).not.toBeInTheDocument()
    cleanup()

    msal.authenticated = true
    ready(synced)
    renderPage(1280)
    expect(screen.getByTestId("collection-select-toggle")).toBeInTheDocument()
    expect(tour.steps?.desktop.map((step) => step.target)).toContain(
      '[data-testid="collection-select-toggle"]'
    )
  })

  it("selects units instead of opening them and hands them to the dialog", () => {
    msal.authenticated = true
    ready(synced)
    renderPage(1280)

    fireEvent.click(screen.getByTestId("collection-select-toggle"))
    expect(screen.getByTestId("collection-select-create")).toBeDisabled()
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Titus" }))
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select Marneus Calgar" })
    )
    expect(
      screen.getByRole("checkbox", { name: "Select Titus" })
    ).toHaveAttribute("aria-checked", "true")
    expect(screen.getByTestId("collection-select-count")).toHaveTextContent(
      "2 selected"
    )
    expect(screen.queryByTestId("unit-page")).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId("collection-select-create"))
    expect(screen.getByTestId("bulk-goal-dialog")).toHaveTextContent(
      "Titus, Marneus Calgar"
    )
  })

  it("selects all shown, clears, and ends with Done", () => {
    msal.authenticated = true
    ready(synced)
    renderPage(1280)

    fireEvent.click(screen.getByTestId("collection-select-toggle"))
    fireEvent.click(screen.getByTestId("collection-select-all"))
    expect(screen.getByTestId("collection-select-count")).toHaveTextContent(
      "4 selected"
    )
    fireEvent.click(screen.getByTestId("collection-select-clear"))
    expect(screen.getByTestId("collection-select-count")).toHaveTextContent(
      "0 selected"
    )
    fireEvent.click(screen.getByTestId("collection-select-done"))
    expect(
      screen.queryByTestId("collection-select-bar")
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("collection-select-unit")
    ).not.toBeInTheDocument()
  })

  it("ends select mode once the dialog created every unit's goals", () => {
    msal.authenticated = true
    ready(synced)
    renderPage(1280)

    fireEvent.click(screen.getByTestId("collection-select-toggle"))
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Titus" }))
    fireEvent.click(screen.getByTestId("collection-select-create"))
    fireEvent.click(screen.getByRole("button", { name: "created" }))
    expect(
      screen.queryByTestId("collection-select-bar")
    ).not.toBeInTheDocument()
  })

  it("keeps a checkbox on every desktop Roster row, without select mode, and the rows still link", () => {
    msal.authenticated = true
    ready(synced)
    renderPage(1280, "/my-game/collection?view=roster")

    expect(
      screen.queryByTestId("collection-select-toggle")
    ).not.toBeInTheDocument()
    expect(tour.steps?.desktop.map((step) => step.target)).not.toContain(
      '[data-testid="collection-select-toggle"]'
    )
    expect(screen.getAllByTestId("collection-select-unit")).toHaveLength(4)
    expect(screen.getAllByTestId("collection-owned-row")[0]).toHaveAttribute(
      "href"
    )
    expect(
      screen.queryByTestId("collection-select-bar")
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Titus" }))
    expect(screen.getByRole("checkbox", { name: "Select Titus" })).toBeChecked()
    expect(screen.getByTestId("collection-select-count")).toHaveTextContent(
      "1 selected"
    )

    fireEvent.click(screen.getByTestId("collection-select-done"))
    expect(
      screen.queryByTestId("collection-select-bar")
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("checkbox", { name: "Select Titus" })
    ).not.toBeChecked()
  })

  it("keeps select mode for the Roster on a phone", () => {
    msal.authenticated = true
    ready(synced)
    renderPage(420, "/my-game/collection?view=roster")

    expect(screen.getByTestId("collection-select-toggle")).toBeInTheDocument()
    expect(
      screen.queryByTestId("collection-select-unit")
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId("collection-select-toggle"))
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Titus" }))
    expect(
      screen.getByRole("checkbox", { name: "Select Titus" })
    ).toHaveAttribute("aria-checked", "true")
    expect(screen.getByTestId("collection-select-count")).toHaveTextContent(
      "1 selected"
    )
    expect(screen.queryByTestId("unit-page")).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId("collection-select-done"))
    expect(
      screen.queryByTestId("collection-select-bar")
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("collection-select-unit")
    ).not.toBeInTheDocument()
  })

  it("keeps the bar while a Roster pick stays selected after leaving the Roster", () => {
    msal.authenticated = true
    ready(synced)
    renderPage(1280, "/my-game/collection?view=roster")

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Titus" }))
    fireEvent.click(screen.getByRole("radio", { name: "Cards" }))
    expect(screen.getByTestId("collection-select-count")).toHaveTextContent(
      "1 selected"
    )
  })

  it("ends select mode when Compare is turned on", () => {
    msal.authenticated = true
    ready(synced)
    // A fresh element each time, so a rerender reaches the page and reads the new compare state.
    const tree = () => (
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={["/my-game/collection"]}>
          <CollectionPage />
        </MemoryRouter>
      </I18nextProvider>
    )
    setViewportWidth(1280)
    const view = render(tree())

    fireEvent.click(screen.getByTestId("collection-select-toggle"))
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Titus" }))
    compareState.current = { mode: "loading" }
    view.rerender(tree())
    compareState.current = { mode: "off" }
    view.rerender(tree())
    expect(
      screen.queryByTestId("collection-select-bar")
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("collection-select-toggle")).toBeInTheDocument()
  })
})

describe("CollectionPage Goals filter", () => {
  beforeEach(() => {
    msal.authenticated = true
    goalsState.current = {
      status: "ready",
      unitIds: new Set(["ultraTitus", "blackHaarken"]),
    }
  })
  afterEach(() => {
    goalsState.current = { status: "unavailable" }
  })

  it.each([
    ["With goals", "with", 2],
    ["Without goals", "without", 2],
  ])("lists only the units %s and counts as one filter", (option, value, n) => {
    ready(synced)
    renderPage(1280)

    fireEvent.click(screen.getByRole("button", { name: "Filters" }))
    const panel = screen.getByRole("dialog", { name: "Filters" })
    fireEvent.click(within(panel).getByRole("combobox", { name: "Goals" }))
    fireEvent.click(screen.getByRole("option", { name: option }))
    expect(
      within(panel).getByRole("heading", { name: "Unit · 1" })
    ).toBeInTheDocument()
    fireEvent.click(within(panel).getByRole("button", { name: "Done" }))

    const names = screen.getAllByRole("link").map((link) => link.textContent)
    expect(names).toHaveLength(n)
    expect(names.some((name) => name.includes("Titus"))).toBe(value === "with")
    expect(
      screen.getByRole("button", { name: "Filters, 1 active" })
    ).toBeInTheDocument()
    expect(screen.getByTestId("location")).toHaveTextContent(`?goals=${value}`)
  })

  it("leaves the filter out and keeps its link while the goals are not known", () => {
    goalsState.current = { status: "unavailable" }
    ready(synced)
    renderPage(1280, "/my-game/collection?goals=with")

    expect(screen.getAllByRole("link")).toHaveLength(4)
    expect(screen.getByTestId("location")).toHaveTextContent("?goals=with")
    fireEvent.click(screen.getByRole("button", { name: "Filters" }))
    expect(
      screen.queryByRole("combobox", { name: "Goals" })
    ).not.toBeInTheDocument()
  })
})
