import { render, screen } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { RegisteredGuild } from "@/entities/guild"

const registerGuild = vi.fn()

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
  }),
}))

vi.mock("@/entities/guild/api/guild.api", () => ({
  registerGuild: (...args: unknown[]) => registerGuild(...args),
}))

vi.mock("@/shared/api", () => ({
  apiIssue: (error: unknown, ...codes: string[]) =>
    error instanceof Error &&
    codes.includes((error as { issueCode?: string }).issueCode ?? "")
      ? error
      : null,
  ApiError: class ApiError extends Error {
    status: number
    issueCode?: string
    constructor(
      status: number,
      message: string,
      problem: { issueCode?: string } = {}
    ) {
      super(message)
      this.status = status
      this.issueCode = problem.issueCode
    }
  },
}))

import { ApiError } from "@/shared/api"

import { ReplaceGuildApiKeyCard } from "./replace-guild-api-key-card"

const guild: RegisteredGuild = {
  guildId: "guild-1",
  tacticusGuildId: "tacticus-guild-1",
  tag: "TAG",
  name: "My Guild",
  level: 5,
  lastSyncSucceededAt: "2026-09-11T10:00:00.000Z",
  callerRole: "Leader",
  canSynchronize: true,
  callerClaimState: "verified",
  canManageMembers: true,
  pendingClaimCount: 0,
  confirmedLeaderMemberIds: [],

  raidAccess: { officer: "WholeGuild", member: "OwnAndAggregates" },

  callerRaidAccess: "WholeGuild",
  members: [],
}

beforeEach(() => {
  registerGuild.mockReset()
})

const keyInput = () =>
  screen.getByLabelText("guild.settings.apiKey.label", { selector: "input" })
const replaceButton = () =>
  screen.getByRole("button", { name: "guild.settings.apiKey.replace" })

describe("ReplaceGuildApiKeyCard", () => {
  it("re-registers the guild with the new key and hands back the updated guild", async () => {
    const updated = { ...guild, level: 6 }
    registerGuild.mockResolvedValue(updated)
    const onReplaced = vi.fn()
    render(<ReplaceGuildApiKeyCard guild={guild} onReplaced={onReplaced} />)

    expect(replaceButton()).toBeDisabled()
    await userEvent.type(keyInput(), "  new-key  ")
    await userEvent.click(replaceButton())

    expect(registerGuild.mock.calls[0]?.[0]).toEqual({
      guildApiToken: "new-key",
    })
    expect(onReplaced).toHaveBeenCalledWith(updated)
    expect(await screen.findByRole("status")).toHaveTextContent(
      "guild.settings.apiKey.replaced"
    )
    expect(keyInput()).toHaveValue("")
  })

  it("links to the Tacticus API portal", () => {
    render(<ReplaceGuildApiKeyCard guild={guild} onReplaced={vi.fn()} />)

    expect(
      screen.getByRole("link", { name: /guild\.apiKeySteps\.getKey/ })
    ).toHaveAttribute("href", "https://api.tacticusgame.com")
  })

  it("shows the API's message when Tacticus rejects the key", async () => {
    registerGuild.mockRejectedValue(new ApiError(403, "Not a Co-Leader."))
    const onReplaced = vi.fn()
    render(<ReplaceGuildApiKeyCard guild={guild} onReplaced={onReplaced} />)

    await userEvent.type(keyInput(), "bad-key")
    await userEvent.click(replaceButton())

    expect(await screen.findByText("Not a Co-Leader.")).toBeInTheDocument()
    expect(onReplaced).not.toHaveBeenCalled()
  })

  it("names the confirmation it needs and keeps the typed key", async () => {
    registerGuild.mockRejectedValue(
      new ApiError(403, "server text", {
        issueCode: "guildVerificationRequired",
      })
    )
    render(<ReplaceGuildApiKeyCard guild={guild} onReplaced={vi.fn()} />)

    await userEvent.type(keyInput(), "new-key")
    await userEvent.click(replaceButton())

    expect(
      await screen.findByText("guild.settings.apiKey.verificationRequired")
    ).toBeInTheDocument()
    expect(keyInput()).toHaveValue("new-key")
  })

  it("names the confirmed leaders who can confirm the caller", async () => {
    registerGuild.mockRejectedValue(
      new ApiError(403, "server text", {
        issueCode: "guildVerificationRequired",
      })
    )
    render(
      <ReplaceGuildApiKeyCard
        guild={{
          ...guild,
          callerRole: "CoLeader",
          callerClaimState: "pending",
          canManageMembers: false,
          confirmedLeaderMemberIds: ["member-leader"],
          members: [
            {
              guildMemberId: "member-leader",
              maskedTacticusUserId: "••••1111",
              linkedPlayerName: "Bob",
              isLinked: true,
              role: "Leader",
              level: 50,
              lastActiveInGameOn: null,
              lastActiveInPlannerOn: null,
              displayLabel: "Bob",
              assignedName: null,
            },
          ],
        }}
        onReplaced={vi.fn()}
      />
    )

    await userEvent.type(keyInput(), "new-key")
    await userEvent.click(replaceButton())

    expect(
      await screen.findByText(
        'guild.settings.apiKey.verificationRequiredAsk {"names":"Bob"}'
      )
    ).toBeInTheDocument()
  })

  it("tells members only a Leader or Co-Leader can replace the key", () => {
    render(
      <ReplaceGuildApiKeyCard
        guild={{ ...guild, callerRole: "Member", canSynchronize: false }}
        onReplaced={vi.fn()}
      />
    )

    expect(
      screen.getByText("guild.settings.apiKey.leadersOnly")
    ).toBeInTheDocument()
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "guild.settings.apiKey.replace" })
    ).not.toBeInTheDocument()
  })
})
