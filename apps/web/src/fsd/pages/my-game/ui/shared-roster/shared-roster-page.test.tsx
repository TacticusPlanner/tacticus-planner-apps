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
import userEvent from "@testing-library/user-event"
import type { Rarity, UnitId } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import type { SharedRoster } from "@/entities/account"
import { ApiError } from "@/shared/api"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { cleanup, render, screen, within } from "@/test/render"

import type { CollectionQuery } from "../../model/collection-query"
import { buildCollectionView } from "../../model/collection-view"
import type {
  CollectionCatalog,
  CollectionRoster,
} from "../../model/collection-view"
import type {
  CollectionRosterOverride,
  CollectionViewState,
} from "../../model/use-collection-view"
import { SharedRosterPage } from "./shared-roster-page"

const api = vi.hoisted(() => ({
  getShareLink: vi.fn(),
  replaceShareLink: vi.fn(),
  deleteShareLink: vi.fn(),
  getSharedRoster: vi.fn(),
}))
vi.mock("@/entities/account/api/share-link.api", () => api)

vi.mock("@/features/unit-filters", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/unit-filters")>()),
  useUnitFilterOptions: () => ({
    factions: [
      { id: "Ultramarines", name: "Ultramarines", alliance: "Imperial" },
    ],
    hits: [2],
    movements: [3],
    ranges: [],
    damageTypes: [{ id: "Bolter", name: "Bolter" }],
    traits: [],
    shardSources: [],
  }),
}))

type PlayerCharacter = PlayerDataChunkDto<"characters">[number]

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
  equipmentSlots: [],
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
  ],
  mows: [],
  unlockShardCosts: [
    { rarity: "Epic" as Rarity, shards: 250 },
    { rarity: "Legendary" as Rarity, shards: 400 },
  ],
  equipmentRarity: new Map(),
} as unknown as CollectionCatalog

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
  unitName: (_kind: string, id: string) =>
    ({ ultraTitus: "Titus", ultraCalgar: "Marneus Calgar" })[id] ?? id,
  factionName: (id: string) => id,
  locale: "en",
}

// Lists the owner's roster with the page's own query, like the real hook, and records what the
// page passed in.
const viewCalls = vi.hoisted(() => ({
  queries: [] as CollectionQuery[],
  rosters: [] as (CollectionRosterOverride | undefined)[],
}))
vi.mock("../../model/use-collection-view", () => ({
  useCollectionView: (
    query: CollectionQuery,
    roster?: CollectionRosterOverride
  ): CollectionViewState => {
    viewCalls.queries.push(query)
    viewCalls.rosters.push(roster)
    const owned: CollectionRoster = {
      state: "signedIn",
      characters: [titus],
      mows: [],
      shards: [],
    }
    return {
      status: "ready",
      retry: vi.fn(),
      quickFilters: {
        readyToRankUp: "available",
        needToAscend: "available",
        canPromote: "available",
        canAscend: "available",
        needToLevel: "available",
        blueStarReady: "available",
        missingEquipment: "available",
        abilitiesBehindLevel: "available",
      },
      view: buildCollectionView(catalog, owned, labels, query),
    } as CollectionViewState
  },
}))

const shared: SharedRoster = {
  playerName: "Ragnar",
  syncedAt: new Date().toISOString(),
  roster: {
    takenAt: new Date().toISOString(),
    catalogVersion: "1.40",
    characters: [titus],
    mows: [],
  },
} as unknown as SharedRoster

let i18n: I18n

// The robots meta tag lives in <head>, which Testing Library's screen queries do not cover.
const robotsMeta = () =>
  // eslint-disable-next-line testing-library/no-node-access -- <head> has no role or name to query by
  document.head.querySelector('meta[name="robots"]')

function renderPage(path = "/shared/roster/tok123") {
  render(<SharedRosterPage />, {
    wrapper: i18nWrapper(i18n),
    route: "/shared/roster/:token",
    initialEntries: [path],
  })
}

describe("SharedRosterPage", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  beforeEach(() => {
    viewCalls.queries = []
    viewCalls.rosters = []
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    robotsMeta()?.remove()
  })

  it("shows the owner's roster read-only, with no quick filters, and asks not to be indexed", async () => {
    api.getSharedRoster.mockResolvedValue(shared)
    renderPage()

    expect(
      await screen.findByRole("heading", { name: "Ragnar's roster" })
    ).toBeInTheDocument()
    expect(api.getSharedRoster).toHaveBeenCalledWith(
      "tok123",
      expect.anything()
    )
    expect(screen.getByText(/Read-only, shared by link/)).toBeInTheDocument()
    expect(screen.getByText("Titus")).toBeInTheDocument()
    expect(screen.queryByText("Ready to rank up")).toBeNull()
    expect(screen.queryByRole("button", { name: /Select units/ })).toBeNull()
    expect(viewCalls.rosters.at(-1)?.characters).toEqual([titus])
    expect(robotsMeta()).toHaveAttribute("content", "noindex")
  })

  it("shows plain tiles: a unit's Library page would show the viewer's own unit", async () => {
    api.getSharedRoster.mockResolvedValue(shared)
    renderPage()

    expect(await screen.findByText("Titus")).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /Titus/ })).toBeNull()
  })

  it("leaves the heading out when the owner has no in-game name", async () => {
    api.getSharedRoster.mockResolvedValue({ ...shared, playerName: " " })
    renderPage()

    expect(
      await screen.findByText(/Read-only, shared by link/)
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId("shared-roster-intro")).queryByRole("heading")
    ).toBeNull()
  })

  it("lists only the owner's units with Owned only", async () => {
    const user = userEvent.setup()
    api.getSharedRoster.mockResolvedValue(shared)
    renderPage()

    expect(await screen.findByText("Marneus Calgar")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Owned only" }))

    expect(screen.queryByText("Marneus Calgar")).toBeNull()
    expect(screen.getByText("Titus")).toBeInTheDocument()
  })

  it("says the link doesn't work on a 404", async () => {
    api.getSharedRoster.mockRejectedValue(new ApiError(404, "Not found"))
    renderPage()

    expect(
      await screen.findByText("This link doesn't work")
    ).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "Open my collection" })
    ).toHaveAttribute("href", "/my-game/collection")
  })

  it("says when to try again on a 429, without retrying by itself", async () => {
    api.getSharedRoster.mockRejectedValue(
      new ApiError(429, "Too many", { retryAfterSeconds: 120 })
    )
    renderPage()

    expect(await screen.findByText("Too many views")).toBeInTheDocument()
    expect(screen.getByText(/Try again/)).toBeInTheDocument()
    expect(api.getSharedRoster).toHaveBeenCalledTimes(1)
  })

  // An outage is retried by the query first; a failure it does not retry goes straight to Retry.
  it("offers Retry when the read fails", async () => {
    const user = userEvent.setup()
    api.getSharedRoster
      .mockRejectedValueOnce(new ApiError(400, "Bad request"))
      .mockResolvedValueOnce(shared)
    renderPage()

    await user.click(await screen.findByRole("button", { name: "Retry" }))

    expect(
      await screen.findByRole("heading", { name: "Ragnar's roster" })
    ).toBeInTheDocument()
  })
})
