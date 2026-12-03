import { render, screen, waitFor, within } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { GuildPlayer, GuildPlayerClaim } from "@/entities/guild"

const { api, useIsMobileMock } = vi.hoisted(() => ({
  api: {
    players: vi.fn(),
    setName: vi.fn(),
    confirm: vi.fn(),
    reject: vi.fn(),
    confirmAll: vi.fn(),
  },
  useIsMobileMock: vi.fn(() => false),
}))

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
  }),
}))

vi.mock("@workspace/ui/hooks/use-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) => {
      if (call.path === "/api/v1/guild/players") return api.players()
      if (call.path === "/api/v1/guild/players/{playerId}/name")
        return api.setName(call.params?.path?.playerId, call.body)
      if (call.path === "/api/v1/guild/members/confirm")
        return api.confirmAll(call.body)
      if (call.path.endsWith("/confirm"))
        return api.confirm(call.params?.path?.guildMemberId, call.body)
      if (call.path.endsWith("/reject"))
        return api.reject(call.params?.path?.guildMemberId, call.body)
      throw new Error(`Unexpected call ${call.method} ${call.path}`)
    }),
  }
})

import { ApiError } from "@/shared/api"

import { GuildPlayersCard } from "./guild-players-card"

function claim(overrides: Partial<GuildPlayerClaim> = {}): GuildPlayerClaim {
  return {
    profileClaimId: "claim",
    state: "pending",
    method: null,
    tacticusName: "Bob",
    nameMatch: "noAssignedName",
    isCaller: false,
    canReject: true,
    ...overrides,
  }
}

function player(
  id: string,
  overrides: Partial<GuildPlayer> = {},
  memberClaim: GuildPlayerClaim | null = claim({
    profileClaimId: `claim-${id}`,
  }),
  role: "Leader" | "CoLeader" | "Officer" | "Member" = "Member"
): GuildPlayer {
  return {
    playerId: id,
    maskedTacticusUserId: `••••••••${id.padStart(4, "0")}`,
    assignedName: null,
    lastHitAt: null,
    member: {
      guildMemberId: `member-${id}`,
      role,
      level: 30,
      claim: memberClaim,
    },
    ...overrides,
  }
}

const caller = player(
  "1",
  { assignedName: "Me" },
  claim({
    state: "verified",
    method: "key",
    isCaller: true,
    canReject: false,
    nameMatch: "matches",
  }),
  "Leader"
)

function serve(...players: GuildPlayer[]) {
  api.players.mockResolvedValue({ players: [caller, ...players] })
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  useIsMobileMock.mockReturnValue(false)
  api.setName.mockResolvedValue(undefined)
  api.confirm.mockResolvedValue(undefined)
  api.reject.mockResolvedValue(undefined)
})

const NAME_ITEM = /guild\.players\.actions\.(set|edit)Name/

/** Opens a row's "…" menu. */
async function openMenu(row: HTMLElement) {
  await userEvent.click(
    within(row).getByRole("button", { name: /guild\.players\.actions\.more/ })
  )
}

/** Picks an item from a row's "…" menu. */
async function choose(row: HTMLElement, item: string | RegExp) {
  await openMenu(row)
  await userEvent.click(await screen.findByRole("menuitem", { name: item }))
}

const rowOf = (label: string) =>
  screen
    .getByText(label)
    .closest<HTMLElement>(
      '[data-testid="guild-player-row"], [data-testid="guild-player-card"]'
    )!

describe("GuildPlayersCard", () => {
  it("shows a loading state, then a table of members with their claims", async () => {
    serve(
      player("2", {}, null),
      player(
        "3",
        { assignedName: "Dark" },
        claim({ nameMatch: "differs", tacticusName: "Bob" })
      )
    )
    render(<GuildPlayersCard />)

    expect(
      screen.getByRole("status", { name: "guild.players.loading" })
    ).toBeInTheDocument()
    const table = await screen.findByTestId("guild-players-table")
    expect(within(table).getAllByTestId("guild-player-row")).toHaveLength(3)
    expect(
      within(rowOf("••••••••0002")).getByText("guild.players.status.noAccount")
    ).toBeInTheDocument()
    expect(
      within(rowOf("Dark")).getByTestId("guild-player-warning")
    ).toHaveTextContent("guild.players.warning.differs")
    await openMenu(rowOf("Me"))
    expect(
      screen.queryByRole("menuitem", { name: "guild.players.actions.confirm" })
    ).toBeNull()
    await userEvent.keyboard("{Escape}")
    const confirmed = within(
      within(rowOf("Me")).getByTestId("guild-player-claim")
    ).getByText("guild.players.status.verified", { exact: false })
    expect(confirmed).toHaveTextContent(
      "guild.players.status.verified · guild.players.method.key"
    )
  })

  it("labels a member by their in-game name and puts Set name and Confirm claim in its menu", async () => {
    serve(
      player(
        "2",
        {},
        claim({ profileClaimId: "claim-2", tacticusName: "Kraken" })
      )
    )
    render(<GuildPlayersCard />)

    const row = await waitFor(() => rowOf("Kraken"))
    expect(within(row).getByText("••••••••0002")).toBeInTheDocument()
    await openMenu(row)
    expect(
      screen.getByRole("menuitem", { name: "guild.players.actions.setName" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("menuitem", { name: "guild.players.actions.confirm" })
    ).toBeInTheDocument()
  })

  it("lays players out as cards on mobile", async () => {
    useIsMobileMock.mockReturnValue(true)
    serve(player("2"))
    render(<GuildPlayersCard />)

    const cards = await screen.findByTestId("guild-players-cards")
    expect(within(cards).getAllByTestId("guild-player-card")).toHaveLength(2)
    await openMenu(rowOf("••••••••0002"))
    expect(
      screen.getByRole("menuitem", { name: "guild.players.actions.confirm" })
    ).toBeInTheDocument()
  })

  it("shows a failure with retry", async () => {
    api.players.mockRejectedValueOnce(new ApiError(500, "boom"))
    render(<GuildPlayersCard />)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "guild.players.loadError"
    )
    serve()
    await userEvent.click(
      screen.getByRole("button", { name: "guild.players.retry" })
    )
    expect(await screen.findByTestId("guild-players-table")).toBeInTheDocument()
  })

  it("keeps former players collapsed until opened", async () => {
    serve(player("9", { member: null, lastHitAt: "2026-11-01T00:00:00Z" }))
    render(<GuildPlayersCard />)

    const toggle = await screen.findByTestId("guild-players-former-toggle")
    expect(screen.queryByTestId("guild-players-former")).toBeNull()
    await userEvent.click(toggle)
    expect(
      within(screen.getByTestId("guild-players-former")).getByText(
        "••••••••0009"
      )
    ).toBeInTheDocument()
  })

  it("advises confirming a second leader while the caller is the only one", async () => {
    serve(player("2", {}, claim(), "CoLeader"))
    render(<GuildPlayersCard />)

    expect(
      await screen.findByTestId("guild-players-second-leader")
    ).toBeInTheDocument()
  })

  describe("names", () => {
    it("saves a trimmed name, and clears one", async () => {
      serve(player("2"), player("3", { assignedName: "Old" }))
      render(<GuildPlayersCard />)
      await screen.findByTestId("guild-players-table")

      await choose(rowOf("••••••••0002"), NAME_ITEM)
      await userEvent.type(
        screen.getByTestId("guild-player-name-input"),
        "  New  "
      )
      await userEvent.click(
        screen.getByRole("button", { name: "guild.players.name.save" })
      )
      await waitFor(() =>
        expect(api.setName).toHaveBeenCalledWith("2", { name: "New" })
      )

      await choose(rowOf("Old"), NAME_ITEM)
      await userEvent.click(
        screen.getByRole("button", { name: "guild.players.name.clear" })
      )
      await waitFor(() =>
        expect(api.setName).toHaveBeenCalledWith("3", { name: null })
      )
    })

    it("refuses a name over the limit", async () => {
      serve(player("2"))
      render(<GuildPlayersCard />)
      await screen.findByTestId("guild-players-table")

      await choose(rowOf("••••••••0002"), NAME_ITEM)
      await userEvent.type(
        screen.getByTestId("guild-player-name-input"),
        "x".repeat(51)
      )

      expect(
        screen.getByText(/guild\.players\.name\.tooLong/)
      ).toBeInTheDocument()
      expect(
        screen.getByRole("button", { name: "guild.players.name.save" })
      ).toBeDisabled()
    })

    it("keeps the typed name and shows the error when saving fails", async () => {
      serve(player("2"))
      api.setName.mockRejectedValue(new ApiError(400, "Name refused."))
      render(<GuildPlayersCard />)
      await screen.findByTestId("guild-players-table")

      await choose(rowOf("••••••••0002"), NAME_ITEM)
      await userEvent.type(
        screen.getByTestId("guild-player-name-input"),
        "Typed"
      )
      await userEvent.click(
        screen.getByRole("button", { name: "guild.players.name.save" })
      )

      expect(await screen.findByText("Name refused.")).toBeInTheDocument()
      expect(screen.getByTestId("guild-player-name-input")).toHaveValue("Typed")
    })

    it("keeps an unsaved name over a refetch", async () => {
      serve(player("2"), player("3"))
      render(<GuildPlayersCard />)
      await screen.findByTestId("guild-players-table")
      await choose(rowOf("••••••••0002"), NAME_ITEM)
      await userEvent.type(
        screen.getByTestId("guild-player-name-input"),
        "Draft"
      )
      // Closing the dialog without Cancel keeps the draft.
      await userEvent.keyboard("{Escape}")

      // Confirming another player refreshes the list.
      await choose(rowOf("••••••••0003"), "guild.players.actions.confirm")

      await waitFor(() => expect(api.players).toHaveBeenCalledTimes(2))
      await choose(rowOf("••••••••0002"), NAME_ITEM)
      expect(screen.getByTestId("guild-player-name-input")).toHaveValue("Draft")
    })

    it("warns when another member already has the name", async () => {
      serve(player("2", { assignedName: "Dark" }), player("3"))
      render(<GuildPlayersCard />)
      await screen.findByTestId("guild-players-table")

      await choose(rowOf("••••••••0003"), NAME_ITEM)
      await userEvent.type(
        screen.getByTestId("guild-player-name-input"),
        "dark"
      )

      expect(
        screen.getByTestId("guild-player-name-duplicate")
      ).toBeInTheDocument()
    })
  })

  describe("decisions", () => {
    it("confirms a plain claim at once with the shown claim id", async () => {
      serve(player("2"))
      render(<GuildPlayersCard />)
      await screen.findByTestId("guild-players-table")

      await choose(rowOf("••••••••0002"), "guild.players.actions.confirm")

      await waitFor(() =>
        expect(api.confirm).toHaveBeenCalledWith("member-2", {
          profileClaimId: "claim-2",
        })
      )
    })

    it("asks before confirming a claim whose names differ", async () => {
      serve(
        player(
          "2",
          { assignedName: "Dark" },
          claim({ profileClaimId: "claim-2", nameMatch: "differs" })
        )
      )
      render(<GuildPlayersCard />)
      await screen.findByTestId("guild-players-table")

      await choose(rowOf("Dark"), "guild.players.actions.confirm")
      expect(api.confirm).not.toHaveBeenCalled()
      const dialog = screen.getByTestId("guild-players-decision-dialog")
      expect(dialog).toHaveTextContent("guild.players.confirmAsk.differs")
      await userEvent.click(
        within(dialog).getByRole("button", {
          name: "guild.players.confirmAsk.submit",
        })
      )

      await waitFor(() => expect(api.confirm).toHaveBeenCalled())
    })

    it("asks before rejecting and says the account loses its id", async () => {
      serve(player("2"))
      render(<GuildPlayersCard />)
      await screen.findByTestId("guild-players-table")

      await choose(rowOf("••••••••0002"), "guild.players.actions.reject")
      const dialog = screen.getByTestId("guild-players-decision-dialog")
      expect(dialog).toHaveTextContent("guild.players.reject.description")
      await userEvent.click(
        within(dialog).getByRole("button", {
          name: "guild.players.reject.submit",
        })
      )

      await waitFor(() =>
        expect(api.reject).toHaveBeenCalledWith("member-2", {
          profileClaimId: "claim-2",
        })
      )
    })

    it("reloads and explains when the claim changed", async () => {
      serve(player("2"))
      api.confirm.mockRejectedValue(
        new ApiError(409, "changed", { issueCode: "guildClaimChanged" })
      )
      render(<GuildPlayersCard />)
      await screen.findByTestId("guild-players-table")

      await choose(rowOf("••••••••0002"), "guild.players.actions.confirm")

      expect(
        await screen.findByTestId("guild-players-notice")
      ).toHaveTextContent("guild.players.claimChanged")
      await waitFor(() => expect(api.players).toHaveBeenCalledTimes(2))
    })

    it("previews exactly the claims Confirm all would confirm and reports the result", async () => {
      serve(
        player("2", {}, claim({ profileClaimId: "claim-2" })),
        player("3", {}, claim({ profileClaimId: "claim-3" })),
        player(
          "4",
          { assignedName: "Named" },
          claim({ profileClaimId: "claim-4", nameMatch: "differs" })
        )
      )
      api.confirmAll.mockResolvedValue({
        confirmed: ["member-2"],
        skipped: ["member-3"],
      })
      render(<GuildPlayersCard />)
      await screen.findByTestId("guild-players-table")

      await userEvent.click(screen.getByTestId("guild-players-confirm-all"))
      const preview = screen.getByTestId("guild-players-confirm-all-preview")
      expect(within(preview).getAllByRole("listitem")).toHaveLength(2)
      await userEvent.click(
        within(
          screen.getByTestId("guild-players-confirm-all-dialog")
        ).getByRole("button", {
          name: "guild.players.confirmAll.submit",
        })
      )

      expect(api.confirmAll).toHaveBeenCalledWith({
        claims: [
          { guildMemberId: "member-2", profileClaimId: "claim-2" },
          { guildMemberId: "member-3", profileClaimId: "claim-3" },
        ],
      })
      expect(
        await screen.findByTestId("guild-players-notice")
      ).toHaveTextContent('"confirmed":1,"skipped":1')
    })

    it("disables Confirm all when nothing qualifies", async () => {
      serve(
        player("2", { assignedName: "Named" }, claim({ nameMatch: "differs" }))
      )
      render(<GuildPlayersCard />)

      expect(
        await screen.findByTestId("guild-players-confirm-all")
      ).toBeDisabled()
    })
  })
})
