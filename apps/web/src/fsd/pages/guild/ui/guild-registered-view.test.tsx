import type { ComponentProps } from "react"
import { render, screen } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  createMemoryRouter,
  RouterProvider,
  useOutletContext,
} from "react-router"

import type { GuildMemberSummary, RegisteredGuild } from "@/entities/guild"

const syncMyGuild = vi.fn()

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
  }),
}))

const { mockAccounts, mockInstance } = vi.hoisted(() => {
  const account = { homeAccountId: "acc-1", username: "test@example.com" }
  return {
    mockAccounts: [account],
    mockInstance: { getActiveAccount: () => account },
  }
})

vi.mock("@azure/msal-react", () => ({
  useMsal: () => ({ accounts: mockAccounts, instance: mockInstance }),
}))

vi.mock("@/entities/guild/api/guild.api", () => ({
  syncMyGuild: (...args: unknown[]) => syncMyGuild(...args),
}))

vi.mock("@/shared/api", () => ({
  ApiError: class ApiError extends Error {
    status: number
    issueCode?: string
    retryAfterSeconds?: number
    constructor(
      status: number,
      message: string,
      problem: { issueCode?: string; retryAfterSeconds?: number } = {}
    ) {
      super(message)
      this.status = status
      this.issueCode = problem.issueCode
      this.retryAfterSeconds = problem.retryAfterSeconds
    }
  },
}))

vi.mock("@/shared/lib", () => ({
  formatRelativeTime: () => "3 hours ago",
}))

vi.mock("./guild-purge-dialog", () => ({
  GuildPurgeDialog: ({ open }: { open: boolean }) => (
    <div data-testid="mock-purge-dialog" data-open={open} />
  ),
}))

vi.mock("./guild-leave-dialog", () => ({
  GuildLeaveDialog: ({ open }: { open: boolean }) => (
    <div data-testid="mock-leave-dialog" data-open={open} />
  ),
}))

import type { GuildOutletContext } from "./guild-outlet-context"
import { GuildRegisteredView } from "./guild-registered-view"

beforeEach(() => {
  syncMyGuild.mockReset()
})

const member = (
  overrides: Partial<GuildMemberSummary> = {}
): GuildMemberSummary => ({
  guildMemberId: "member-1",
  maskedTacticusUserId: "••••••••1234",
  linkedPlayerName: null,
  isLinked: false,
  role: "Member",
  level: 10,
  lastActiveInGameOn: null,
  lastActiveInPlannerOn: null,
  displayLabel: "••••••••1234",
  assignedName: null,
  ...overrides,
})

const baseGuild: RegisteredGuild = {
  guildId: "guild-1",
  tacticusGuildId: "tacticus-guild-1",
  tag: "TAG",
  name: "My Guild",
  level: 5,
  lastSyncSucceededAt: "2026-07-12T09:00:00.000Z",
  callerRole: "Leader",
  canSynchronize: true,
  callerClaimState: "verified",
  canManageMembers: true,
  pendingClaimCount: 0,
  confirmedLeaderMemberIds: [],

  raidAccess: { officer: "WholeGuild", member: "OwnAndAggregates" },

  callerRaidAccess: "WholeGuild",
  members: [member()],
}

function MembersProbe() {
  const { guild } = useOutletContext<GuildOutletContext>()
  return <div data-testid="members-probe">{guild.members.length} member(s)</div>
}

function renderView(
  props: Partial<ComponentProps<typeof GuildRegisteredView>> = {},
  initialPath = "/guild/members"
) {
  const router = createMemoryRouter(
    [
      {
        path: "/guild",
        element: (
          <GuildRegisteredView
            guild={baseGuild}
            onLeft={vi.fn()}
            onPurged={vi.fn()}
            onSynced={vi.fn()}
            {...props}
          />
        ),
        children: [{ path: "members", element: <MembersProbe /> }],
      },
    ],
    { initialEntries: [initialPath] }
  )
  return { ...render(<RouterProvider router={router} />), router }
}

describe("GuildRegisteredView", () => {
  it("renders the guild summary and passes the guild to the routed outlet", () => {
    renderView()

    expect(screen.getByTestId("guild-summary")).toHaveTextContent("My Guild")
    expect(screen.getByTestId("guild-summary")).toHaveTextContent("TAG")
    expect(screen.getByTestId("members-probe")).toHaveTextContent("1 member(s)")
  })

  it("shows Sync and a menu with Leave guild and Delete guild when canSynchronize is true", async () => {
    const user = userEvent.setup()
    renderView({ guild: { ...baseGuild, canSynchronize: true } })

    expect(screen.getByTestId("guild-sync-button")).toBeInTheDocument()
    await user.click(screen.getByTestId("guild-more-actions"))
    expect(await screen.findByTestId("guild-leave-open")).toBeInTheDocument()
    expect(screen.getByTestId("guild-purge-open")).toBeInTheDocument()
  })

  it("hides the sync and delete-guild buttons but keeps Leave guild when canSynchronize is false", () => {
    renderView({
      guild: { ...baseGuild, canSynchronize: false, callerRole: "Member" },
    })

    expect(screen.queryByTestId("guild-sync-button")).not.toBeInTheDocument()
    expect(screen.queryByTestId("guild-more-actions")).not.toBeInTheDocument()
    expect(screen.getByTestId("guild-leave-open")).toBeInTheDocument()
  })

  it("opens the leave dialog from a leader's menu", async () => {
    const user = userEvent.setup()
    renderView()

    await user.click(screen.getByTestId("guild-more-actions"))
    await user.click(await screen.findByTestId("guild-leave-open"))

    expect(screen.getByTestId("mock-leave-dialog")).toHaveAttribute(
      "data-open",
      "true"
    )
  })

  it("opens the leave dialog from the Leave guild button", async () => {
    const user = userEvent.setup()
    renderView({
      guild: { ...baseGuild, canSynchronize: false, callerRole: "Member" },
    })

    expect(screen.getByTestId("mock-leave-dialog")).toHaveAttribute(
      "data-open",
      "false"
    )

    await user.click(screen.getByTestId("guild-leave-open"))

    expect(screen.getByTestId("mock-leave-dialog")).toHaveAttribute(
      "data-open",
      "true"
    )
  })

  it.each([
    [400, "validation"],
    [403, "forbidden"],
  ])(
    "points to leaving the guild when sync fails with %i %s",
    async (status, issueCode) => {
      const { ApiError } = await import("@/shared/api")
      syncMyGuild.mockRejectedValue(
        new ApiError(status, "Tacticus rejected the key.", { issueCode })
      )
      const user = userEvent.setup()

      renderView()
      await user.click(screen.getByTestId("guild-sync-button"))

      expect(await screen.findByTestId("guild-leave-hint")).toHaveTextContent(
        "guild.summary.leaveHint"
      )
      await user.click(screen.getByText("guild.summary.leaveHintAction"))
      expect(screen.getByTestId("mock-leave-dialog")).toHaveAttribute(
        "data-open",
        "true"
      )
    }
  )

  it("does not point to leaving when Tacticus is unavailable", async () => {
    const { ApiError } = await import("@/shared/api")
    syncMyGuild.mockRejectedValue(
      new ApiError(503, "Tacticus is down.", {
        issueCode: "upstreamUnavailable",
      })
    )
    const user = userEvent.setup()

    renderView()
    await user.click(screen.getByTestId("guild-sync-button"))

    expect(await screen.findByTestId("guild-sync-error")).toBeInTheDocument()
    expect(screen.queryByTestId("guild-leave-hint")).not.toBeInTheDocument()
  })

  it("syncs the guild and calls onSynced on success", async () => {
    syncMyGuild.mockResolvedValue(undefined)
    const onSynced = vi.fn()
    const user = userEvent.setup()

    renderView({ onSynced })

    await user.click(screen.getByTestId("guild-sync-button"))

    await vi.waitFor(() => {
      expect(onSynced).toHaveBeenCalledTimes(1)
    })
    expect(syncMyGuild).toHaveBeenCalledOnce()
  })

  it("shows an ApiError's message when sync fails", async () => {
    const { ApiError } = await import("@/shared/api")
    syncMyGuild.mockRejectedValue(
      new ApiError(403, "Only the Leader can sync.")
    )
    const user = userEvent.setup()

    renderView()

    await user.click(screen.getByTestId("guild-sync-button"))

    expect(await screen.findByTestId("guild-sync-error")).toHaveTextContent(
      "Only the Leader can sync."
    )
  })

  it("counts down a guildSyncCooldown and keeps Sync disabled until it ends", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const { ApiError } = await import("@/shared/api")
      syncMyGuild.mockRejectedValue(
        new ApiError(429, "Synchronized moments ago.", {
          issueCode: "guildSyncCooldown",
          retryAfterSeconds: 2,
        })
      )
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

      renderView()
      await user.click(screen.getByTestId("guild-sync-button"))

      expect(await screen.findByTestId("guild-sync-error")).toHaveTextContent(
        'guild.summary.syncCooldown:{"count":2}'
      )
      expect(screen.getByTestId("guild-sync-button")).toBeDisabled()

      await vi.advanceTimersByTimeAsync(2000)

      await vi.waitFor(() =>
        expect(screen.getByTestId("guild-sync-button")).toBeEnabled()
      )
      expect(screen.queryByTestId("guild-sync-error")).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it("counts down a rateLimited 429 with neutral copy, not the just-synchronized one", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const { ApiError } = await import("@/shared/api")
      syncMyGuild.mockRejectedValue(
        new ApiError(429, "Too many requests.", {
          issueCode: "rateLimited",
          retryAfterSeconds: 5,
        })
      )
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

      renderView()
      await user.click(screen.getByTestId("guild-sync-button"))

      expect(await screen.findByTestId("guild-sync-error")).toHaveTextContent(
        'guild.summary.syncRateLimited:{"count":5}'
      )
      expect(screen.getByTestId("guild-sync-button")).toBeDisabled()
    } finally {
      vi.useRealTimers()
    }
  })

  it("explains a 403 (no longer Leader/Co-Leader) with its own message", async () => {
    const { ApiError } = await import("@/shared/api")
    syncMyGuild.mockRejectedValue(
      new ApiError(403, "Only the Leader can sync.", { issueCode: "forbidden" })
    )
    const user = userEvent.setup()

    renderView()
    await user.click(screen.getByTestId("guild-sync-button"))

    expect(await screen.findByTestId("guild-sync-error")).toHaveTextContent(
      "guild.summary.syncForbidden"
    )
  })

  it("opens the purge dialog when the delete-guild button is clicked", async () => {
    const user = userEvent.setup()
    renderView()

    expect(screen.getByTestId("mock-purge-dialog")).toHaveAttribute(
      "data-open",
      "false"
    )

    await user.click(screen.getByTestId("guild-more-actions"))
    await user.click(await screen.findByTestId("guild-purge-open"))

    expect(screen.getByTestId("mock-purge-dialog")).toHaveAttribute(
      "data-open",
      "true"
    )
  })
})
