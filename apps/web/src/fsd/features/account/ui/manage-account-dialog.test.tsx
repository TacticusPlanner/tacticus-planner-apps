import { fireEvent, render, screen } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { CurrentUserState } from "@/entities/account"

const purgeAccount = vi.fn()
const updateTacticusIntegration = vi.fn()
const updateDisplayName = vi.fn()
const logoutRedirect = vi.fn().mockResolvedValue(undefined)
const signOut = vi.fn().mockResolvedValue(undefined)
const refetch = vi.fn()
const applyTacticusIntegrationResult = vi.fn()
const currentUserState = vi.fn<() => CurrentUserState>()
const rememberSignInAccountKept = vi.fn()

vi.mock("../model/sign-in-account-kept-notice", () => ({
  rememberSignInAccountKept: () => rememberSignInAccountKept(),
}))

const successState: CurrentUserState = {
  status: "success",
  user: {
    applicationUserId: "user-1",
    displayName: "Test User",
    suggestedDisplayName: null,
    hasCompletedOnboarding: true,
    tacticusApiKeyMasked: "••••••••abcd",
    tacticusUserIdMasked: "••••••••1234",
    tacticusUserId: "1a2b3c4d-1a2b-1a2b-1a2b-1a2b3c4d1234",
    analyticsId: "analytics-id-1",
  },
}

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
  }),
}))

vi.mock("@azure/msal-react", () => ({
  useMsal: () => ({
    accounts: [{ homeAccountId: "acc-1", username: "test@example.com" }],
    instance: {
      getActiveAccount: () => ({
        homeAccountId: "acc-1",
        localAccountId: "0f8c2c51-6a2e-4b7a-9d3e-1c2b3a4d5e6f",
        username: "test@example.com",
      }),
      logoutRedirect,
    },
  }),
}))

vi.mock("@/shared/auth", async () => {
  const { getPlannerAccountId, useSignedInAccount } =
    await vi.importActual<typeof import("@/shared/auth")>("@/shared/auth")
  return {
    getPlannerAccountId,
    useSignedInAccount,
    signOut: (...args: unknown[]) => signOut(...args),
  }
})

vi.mock("@/entities/account", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/account")>()),
  useUpdateDisplayName: () => ({
    isPending: false,
    mutateAsync: updateDisplayName,
  }),
  purgeAccount: (...args: unknown[]) => purgeAccount(...args),
  updateTacticusIntegration: (...args: unknown[]) =>
    updateTacticusIntegration(...args),
  applyTacticusIntegrationResult: (...args: unknown[]) =>
    applyTacticusIntegrationResult(...args),
  useCurrentUser: () => ({ refetch, state: currentUserState() }),
}))

vi.mock("@/shared/api", () => ({ ApiError: class ApiError extends Error {} }))

import { ManageAccountDialog } from "./manage-account-dialog"

describe("ManageAccountDialog", () => {
  beforeEach(() => {
    currentUserState.mockReturnValue(successState)
    purgeAccount.mockReset()
    updateTacticusIntegration.mockReset()
    updateDisplayName.mockReset()
    logoutRedirect.mockClear()
    signOut.mockClear()
    rememberSignInAccountKept.mockClear()
    refetch.mockClear()
    applyTacticusIntegrationResult.mockClear()
  })

  it("renders nothing when there is no account or the current user hasn't loaded yet", () => {
    currentUserState.mockReturnValue({ status: "loading" })
    const { container } = render(
      <ManageAccountDialog onOpenChange={vi.fn()} open />
    )

    expect(container).toBeEmptyDOMElement()
  })

  it("links out to where a key is obtained, opening in a new tab safely", () => {
    render(<ManageAccountDialog onOpenChange={vi.fn()} open />)

    const link = screen.getByTestId("manage-account-get-key-link")
    expect(link).toHaveAttribute("href", "https://api.tacticusgame.com")
    expect(link).toHaveAttribute("target", "_blank")
    // noopener keeps the opened page from reaching back through window.opener.
    expect(link).toHaveAttribute("rel", "noopener noreferrer")
  })

  it("shows Cancel beside the open tab's main button in the footer", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<ManageAccountDialog onOpenChange={onOpenChange} open />)

    const close = screen.getByTestId("manage-account-close")
    const footer = close.parentElement
    expect(footer).toContainElement(
      screen.getByTestId("manage-account-integration-submit")
    )

    await user.click(screen.getByTestId("manage-account-tab-account"))
    expect(footer).toContainElement(
      screen.getByTestId("manage-account-purge-submit")
    )
    expect(
      screen.queryByTestId("manage-account-integration-submit")
    ).not.toBeInTheDocument()

    await user.click(close)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  describe("profile tab", () => {
    async function openProfileTab() {
      const user = userEvent.setup()
      render(<ManageAccountDialog onOpenChange={vi.fn()} open />)
      await user.click(screen.getByTestId("manage-account-tab-profile"))
      return user
    }

    it("shows the confirmed name and saves an edit without touching identity fields", async () => {
      updateDisplayName.mockResolvedValue({})
      const user = await openProfileTab()

      const input = screen.getByTestId("manage-account-display-name-input")
      expect(input).toHaveValue("Test User")
      expect(
        screen.getByTestId("manage-account-display-name-submit")
      ).toBeDisabled()

      await user.clear(input)
      await user.type(input, "Commander Ada")
      await user.click(screen.getByTestId("manage-account-display-name-submit"))

      await vi.waitFor(() =>
        expect(updateDisplayName).toHaveBeenCalledWith("Commander Ada")
      )
      expect(
        await screen.findByTestId("manage-account-display-name-success")
      ).toBeVisible()
      expect(updateTacticusIntegration).not.toHaveBeenCalled()
    })

    it("keeps the draft and shows a retryable error when the save fails", async () => {
      updateDisplayName.mockRejectedValue(new Error("offline"))
      const user = await openProfileTab()

      const input = screen.getByTestId("manage-account-display-name-input")
      await user.clear(input)
      await user.type(input, "Commander Ada")
      await user.click(screen.getByTestId("manage-account-display-name-submit"))

      expect(
        await screen.findByTestId("manage-account-display-name-error")
      ).toBeVisible()
      expect(input).toHaveValue("Commander Ada")
      expect(
        screen.getByTestId("manage-account-display-name-submit")
      ).toBeEnabled()
    })

    it("rejects an empty name before calling the API", async () => {
      const user = await openProfileTab()

      await user.clear(screen.getByTestId("manage-account-display-name-input"))

      expect(
        screen.getByTestId("manage-account-display-name-submit")
      ).toBeDisabled()
      expect(updateDisplayName).not.toHaveBeenCalled()
    })
  })

  it("saves the Tacticus integration and patches the current user from the response", async () => {
    const saved = { tacticusApiKeyConfigured: true }
    updateTacticusIntegration.mockResolvedValue(saved)
    const user = userEvent.setup()
    render(<ManageAccountDialog onOpenChange={vi.fn()} open />)

    await user.type(
      screen.getByTestId("manage-account-api-key-input"),
      " new-key "
    )
    await user.click(screen.getByTestId("manage-account-integration-submit"))

    await vi.waitFor(() => {
      expect(updateTacticusIntegration).toHaveBeenCalledWith(
        {
          clearTacticusUserId: false,
          tacticusApiKey: "new-key",
          tacticusUserId: null,
        },
        expect.anything()
      )
    })
    expect(applyTacticusIntegrationResult).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      saved
    )
    expect(refetch).not.toHaveBeenCalled()
    expect(
      screen.getByTestId("manage-account-integration-success")
    ).toBeVisible()
  })

  it("shows an error message when saving the Tacticus integration fails", async () => {
    updateTacticusIntegration.mockRejectedValue(new Error("boom"))
    const user = userEvent.setup()
    render(<ManageAccountDialog onOpenChange={vi.fn()} open />)

    await user.click(screen.getByTestId("manage-account-integration-submit"))

    await vi.waitFor(() => {
      expect(
        screen.getByTestId("manage-account-integration-error")
      ).toHaveTextContent("manageAccount.integration.genericError")
    })
    expect(refetch).not.toHaveBeenCalled()
    expect(applyTacticusIntegrationResult).not.toHaveBeenCalled()
  })

  it("drops the API's user-id answer once the user edits the id", async () => {
    const { ApiError } = await import("@/shared/api")
    updateTacticusIntegration.mockRejectedValue(
      Object.assign(new ApiError(409, "Already linked."), {
        issueCode: "tacticusUserIdInUse",
      })
    )
    const user = userEvent.setup()
    render(<ManageAccountDialog onOpenChange={vi.fn()} open />)

    const input = screen.getByTestId("manage-account-user-id-input")
    fireEvent.change(input, {
      target: { value: "3f2504e0-4f89-11d3-9a0c-0305e82c3301" },
    })
    await user.click(screen.getByTestId("manage-account-integration-submit"))
    expect(
      await screen.findByTestId("manage-account-user-id-error")
    ).toHaveTextContent("tacticusUserId.inUse")

    fireEvent.change(input, {
      target: { value: "3f2504e0-4f89-11d3-9a0c-0305e82c3302" },
    })

    expect(
      screen.queryByTestId("manage-account-user-id-error")
    ).not.toBeInTheDocument()
  })

  it("disables and clears the user id field when 'remove user id' is checked, and sends clearTacticusUserId", async () => {
    updateTacticusIntegration.mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<ManageAccountDialog onOpenChange={vi.fn()} open />)

    await user.type(screen.getByTestId("manage-account-user-id-input"), "1234")
    await user.click(screen.getByTestId("manage-account-remove-user-id"))
    expect(screen.getByTestId("manage-account-user-id-input")).toBeDisabled()

    await user.click(screen.getByTestId("manage-account-integration-submit"))

    await vi.waitFor(() => {
      expect(updateTacticusIntegration).toHaveBeenCalledWith(
        {
          clearTacticusUserId: true,
          tacticusApiKey: null,
          tacticusUserId: null,
        },
        expect.anything()
      )
    })
  })

  it("shows an error message when the purge itself fails", async () => {
    purgeAccount.mockRejectedValue(new Error("purge boom"))
    const user = userEvent.setup()
    render(<ManageAccountDialog onOpenChange={vi.fn()} open />)

    await user.click(screen.getByTestId("manage-account-tab-account"))
    fireEvent.change(
      screen.getByTestId("manage-account-purge-confirmation-input"),
      { target: { value: "Confirm" } }
    )
    await user.click(screen.getByTestId("manage-account-purge-submit"))

    await vi.waitFor(() => {
      expect(
        screen.getByTestId("manage-account-purge-error")
      ).toHaveTextContent("manageAccount.account.purgeGenericError")
    })
    expect(logoutRedirect).not.toHaveBeenCalled()
  })

  it("keeps the purge action disabled until the confirmation word is typed exactly", async () => {
    purgeAccount.mockResolvedValue({ signInAccountDeleted: false })

    const user = userEvent.setup()
    render(<ManageAccountDialog onOpenChange={vi.fn()} open />)

    await user.click(screen.getByTestId("manage-account-tab-account"))

    const submit = screen.getByTestId("manage-account-purge-submit")
    const input = screen.getByTestId("manage-account-purge-confirmation-input")

    expect(submit).toBeDisabled()

    fireEvent.change(input, { target: { value: "confirm" } })
    expect(submit).toBeDisabled()

    fireEvent.change(input, { target: { value: "Confirm" } })
    expect(submit).toBeEnabled()

    await user.click(submit)

    await vi.waitFor(() => {
      expect(purgeAccount).toHaveBeenCalledTimes(1)
    })
    expect(purgeAccount).toHaveBeenCalledWith({ deleteSignInAccount: false })
    expect(signOut).toHaveBeenCalledTimes(1)
    // The purge ended the session, so signing out must not depend on the API.
    expect(signOut.mock.lastCall?.[2]).toEqual({ sessionEnded: true })
    expect(rememberSignInAccountKept).not.toHaveBeenCalled()
  })

  it("also deletes the sign-in account when that option is chosen", async () => {
    purgeAccount.mockResolvedValue({ signInAccountDeleted: true })

    const user = userEvent.setup()
    render(<ManageAccountDialog onOpenChange={vi.fn()} open />)

    await user.click(screen.getByTestId("manage-account-tab-account"))
    await user.click(
      screen.getByTestId("manage-account-purge-scope-signInAccount")
    )
    fireEvent.change(
      screen.getByTestId("manage-account-purge-confirmation-input"),
      { target: { value: "Confirm" } }
    )
    await user.click(screen.getByTestId("manage-account-purge-submit"))

    await vi.waitFor(() => {
      expect(purgeAccount).toHaveBeenCalledWith({ deleteSignInAccount: true })
    })
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(rememberSignInAccountKept).not.toHaveBeenCalled()
  })

  it("still cleans up and signs out at once when the sign-in account was kept, leaving a notice", async () => {
    purgeAccount.mockResolvedValue({ signInAccountDeleted: false })
    const onOpenChange = vi.fn()

    const user = userEvent.setup()
    render(<ManageAccountDialog onOpenChange={onOpenChange} open />)

    await user.click(screen.getByTestId("manage-account-tab-account"))
    await user.click(
      screen.getByTestId("manage-account-purge-scope-signInAccount")
    )
    fireEvent.change(
      screen.getByTestId("manage-account-purge-confirmation-input"),
      { target: { value: "Confirm" } }
    )
    await user.click(screen.getByTestId("manage-account-purge-submit"))

    await vi.waitFor(() => expect(signOut).toHaveBeenCalledTimes(1))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(rememberSignInAccountKept).toHaveBeenCalledOnce()
    // The notice is stored before the sign-out redirect leaves the page.
    expect(rememberSignInAccountKept.mock.invocationCallOrder[0]).toBeLessThan(
      signOut.mock.invocationCallOrder[0]!
    )
  })

  it("shows the sign-in method and email on the account tab", async () => {
    const user = userEvent.setup()
    render(<ManageAccountDialog onOpenChange={vi.fn()} open />)

    await user.click(screen.getByTestId("manage-account-tab-account"))

    expect(
      screen.getByTestId("manage-account-sign-in-method")
    ).toHaveTextContent("manageAccount.account.signInMethods.email")
    expect(screen.getByTestId("manage-account-email")).toHaveTextContent(
      "test@example.com"
    )
  })

  it("shows the planner account id and the full Tacticus user id on the integration tab", async () => {
    const user = userEvent.setup()
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined)
    render(<ManageAccountDialog onOpenChange={vi.fn()} open />)

    expect(
      screen.getByRole("textbox", {
        name: "manageAccount.integration.plannerAccountId",
      })
    ).toHaveValue("tp-0f8c2c51-6a2e-4b7a-9d3e-1c2b3a4d5e6f")
    expect(
      screen.getByRole("textbox", {
        name: "manageAccount.integration.currentUserId",
      })
    ).toHaveValue("1a2b3c4d-1a2b-1a2b-1a2b-1a2b3c4d1234")
    // The API key stays masked.
    expect(
      screen.getByTestId("manage-account-current-api-key")
    ).toHaveTextContent("••••••••abcd")

    await user.click(
      screen.getByRole("button", {
        name: /manageAccount\.integration\.copyId.*plannerAccountId/,
      })
    )
    expect(writeText).toHaveBeenCalledWith(
      "tp-0f8c2c51-6a2e-4b7a-9d3e-1c2b3a4d5e6f"
    )
    expect(
      screen.getByText("manageAccount.integration.copied")
    ).toBeInTheDocument()
  })
})
