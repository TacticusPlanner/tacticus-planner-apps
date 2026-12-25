// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { AuthError, InteractionStatus } from "@azure/msal-browser"

const loginRedirect = vi.fn()
const inProgress = vi.fn(() => InteractionStatus.None as InteractionStatus)
const silentSignInStatus = vi.fn(() => "idle")
const toastError = vi.fn()

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock("@workspace/ui/lib/toast", () => ({
  toast: { error: (message: string) => toastError(message) },
}))

vi.mock("@azure/msal-react", () => ({
  useIsAuthenticated: () => false,
  useMsal: () => ({ inProgress: inProgress(), instance: { loginRedirect } }),
}))

const loginRequest = vi.hoisted((): { scopes: string[]; prompt?: string } => ({
  scopes: ["api"],
}))
const leaveForSession = vi.hoisted(() => vi.fn())
const apiSignInAvailable = vi.hoisted(() => vi.fn(() => Promise.resolve(false)))
vi.mock("./session-api", () => ({ apiSignInAvailable }))
vi.mock("./authentication", () => ({
  currentPath: () => `${window.location.pathname}${window.location.search}`,
  leaveForSession,
  forgetQuietRenewal: () => undefined,
  loginRequest,
  recordInteractiveRedirect: () => undefined,
}))

vi.mock("./silent-sign-in", () => ({
  useSilentSignInStatus: () => silentSignInStatus(),
}))

import { setLeavingPage } from "./leaving-page"
import { useSignInRedirect } from "./use-sign-in-redirect"

describe("useSignInRedirect", () => {
  beforeEach(() => {
    loginRedirect.mockReset().mockResolvedValue(undefined)
    inProgress.mockReturnValue(InteractionStatus.None)
    silentSignInStatus.mockReturnValue("idle")
    toastError.mockReset()
    leaveForSession.mockReset()
    apiSignInAvailable.mockResolvedValue(false)
    setLeavingPage(false)
    delete loginRequest.prompt
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  it("starts the login redirect with the app's login request", async () => {
    window.history.replaceState(null, "", "/privacy")
    const { result } = renderHook(() => useSignInRedirect())

    await act(async () => result.current.signIn())

    expect(loginRedirect).toHaveBeenCalledWith({ scopes: ["api"] })
    // The page is leaving.
    expect(result.current.disabled).toBe(true)
    expect(result.current.checkingSignIn).toBe(false)
  })

  it("returns to Home when sign-in starts from the bare landing page", async () => {
    window.history.replaceState(null, "", "/")
    const { result } = renderHook(() => useSignInRedirect())

    await act(async () => result.current.signIn())

    expect(loginRedirect).toHaveBeenCalledWith({
      scopes: ["api"],
      redirectStartPage: `${window.location.origin}/home`,
    })
  })

  it("returns to the landing page when it carries a preserved destination", async () => {
    window.history.replaceState(null, "", "/?next=%2Fplan%2Fgoals")
    const { result } = renderHook(() => useSignInRedirect())

    await act(async () => result.current.signIn())

    expect(loginRedirect).toHaveBeenCalledWith({ scopes: ["api"] })
    window.history.replaceState(null, "", "/")
  })

  it("is disabled while an MSAL interaction is in progress", () => {
    inProgress.mockReturnValue(InteractionStatus.HandleRedirect)

    const { result } = renderHook(() => useSignInRedirect())

    expect(result.current.disabled).toBe(true)
  })

  it("reports the silent sign-in check", () => {
    silentSignInStatus.mockReturnValue("checking")

    const { result } = renderHook(() => useSignInRedirect())

    expect(result.current.checkingSignIn).toBe(true)
  })

  it("toasts the localized error when the redirect fails", async () => {
    loginRedirect.mockRejectedValue(new AuthError("popup_window_error", "x"))

    const { result } = renderHook(() => useSignInRedirect())
    await act(async () => result.current.signIn())

    await waitFor(() => expect(toastError).toHaveBeenCalledWith("auth.error"))
  })

  describe("signUp", () => {
    it("opens account creation and returns to Home from the bare landing page", async () => {
      window.history.replaceState(null, "", "/")
      const { result } = renderHook(() => useSignInRedirect())

      await act(async () => result.current.signUp())

      expect(loginRedirect).toHaveBeenCalledWith({
        scopes: ["api"],
        prompt: "create",
        redirectStartPage: `${window.location.origin}/home`,
      })
    })

    it("keeps a preserved destination", async () => {
      window.history.replaceState(null, "", "/?next=%2Fgoals")
      const { result } = renderHook(() => useSignInRedirect())

      await act(async () => result.current.signUp())

      expect(loginRedirect).toHaveBeenCalledWith({
        scopes: ["api"],
        prompt: "create",
      })
      window.history.replaceState(null, "", "/")
    })

    it("asks for account creation even while a fresh login is armed", async () => {
      loginRequest.prompt = "login"
      window.history.replaceState(null, "", "/privacy")
      const { result } = renderHook(() => useSignInRedirect())

      await act(async () => result.current.signUp())

      expect(loginRedirect).toHaveBeenCalledWith({
        scopes: ["api"],
        prompt: "create",
      })
    })

    it("toasts the localized error when the redirect fails", async () => {
      loginRedirect.mockRejectedValue(new Error("blocked"))
      const { result } = renderHook(() => useSignInRedirect())

      await act(async () => result.current.signUp())

      await waitFor(() => expect(toastError).toHaveBeenCalledWith("auth.error"))
    })
  })
  it("can be tried again after the redirect fails", async () => {
    loginRedirect.mockRejectedValue(new Error("blocked"))
    const { result } = renderHook(() => useSignInRedirect())

    await act(async () => result.current.signIn())

    expect(result.current.disabled).toBe(false)
  })

  describe("while sign-ins go through the API", () => {
    beforeEach(() => apiSignInAvailable.mockResolvedValue(true))

    it("leaves for the API's sign-in with the page to come back to", async () => {
      window.history.replaceState(null, "", "/library?tab=units")
      const { result } = renderHook(() => useSignInRedirect())

      await act(async () => result.current.signIn())

      expect(leaveForSession).toHaveBeenCalledWith({
        returnPath: "/library?tab=units",
        prompt: undefined,
      })
      expect(loginRedirect).not.toHaveBeenCalled()
      expect(result.current.disabled).toBe(true)
    })

    it("opens account creation, and Home from the bare landing page", async () => {
      window.history.replaceState(null, "", "/")
      const { result } = renderHook(() => useSignInRedirect())

      await act(async () => result.current.signUp())

      expect(leaveForSession).toHaveBeenCalledWith({
        returnPath: "/home",
        prompt: "create",
      })
    })
  })
})
