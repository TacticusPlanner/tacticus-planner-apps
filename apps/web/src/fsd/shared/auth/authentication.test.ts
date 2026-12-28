// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => {
  const instance = {
    acquireTokenRedirect: vi.fn(),
    acquireTokenSilent: vi.fn(),
    addEventCallback: vi.fn(),
    clearCache: vi.fn(),
    loginRedirect: vi.fn(),
    getActiveAccount: vi.fn(),
    getAllAccounts: vi.fn(),
    handleRedirectPromise: vi.fn(),
    initialize: vi.fn(),
    setActiveAccount: vi.fn(),
    ssoSilent: vi.fn(),
  }

  return {
    constructor: vi.fn(),
    environment: vi.fn((name: string) => {
      const values: Record<string, string> = {
        VITE_API_SCOPE: "api://planner/access",
        VITE_MSAL_AUTHORITY: "https://tenant.ciamlogin.com/tenant",
        VITE_MSAL_CLIENT_ID: "client-id",
        VITE_MSAL_TENANT_ID: "tenant",
      }
      return values[name]
    }),
    instance,
  }
})

const frames = vi.hoisted(() => ({ blocked: vi.fn(() => false) }))
vi.mock("./hidden-frame-support", () => ({
  hiddenFrameCannotSeeSession: frames.blocked,
}))

const pageReload = vi.hoisted(() => vi.fn())
vi.mock("./redirect-lock", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./redirect-lock")>()),
  reloadPage: pageReload,
}))

// The API's sign-in has its own tests (session-sign-in.test.ts); here every redirect is MSAL's.
vi.mock("./session-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./session-api")>()),
  apiSignInAvailable: () => Promise.resolve(false),
}))

vi.mock("../config/environment", () => ({
  getRequiredEnvironmentValue: mocks.environment,
}))

// Defined once so the module re-imported per test (see beforeEach) shares these classes.
const errors = vi.hoisted(() => {
  class AuthError extends Error {
    errorCode: string
    errorMessage: string

    constructor(errorCode: string, errorMessage = "") {
      super(errorCode)
      this.errorCode = errorCode
      this.errorMessage = errorMessage
    }
  }
  class InteractionRequiredAuthError extends AuthError {}
  class BrowserAuthError extends AuthError {}
  return { AuthError, InteractionRequiredAuthError, BrowserAuthError }
})

vi.mock("@azure/msal-browser", () => {
  const { AuthError, BrowserAuthError, InteractionRequiredAuthError } = errors
  class PublicClientApplication {
    constructor(configuration: unknown) {
      mocks.constructor(configuration)
      return mocks.instance
    }
  }

  return {
    AuthError,
    BrowserAuthError,
    BrowserAuthErrorCodes: {
      getRequestFailed: "get_request_failed",
      noNetworkConnectivity: "no_network_connectivity",
      postRequestFailed: "post_request_failed",
      timedOut: "timed_out",
    },
    BrowserCacheLocation: {
      LocalStorage: "localStorage",
      SessionStorage: "sessionStorage",
    },
    CacheLookupPolicy: { AccessTokenAndRefreshToken: 1 },
    EventType: {
      ACQUIRE_TOKEN_SUCCESS: "acquire-token-success",
      LOGIN_SUCCESS: "login-success",
    },
    InteractionRequiredAuthError,
    InteractionType: { Redirect: "redirect", Silent: "silent" },
    LogLevel: { Error: 0, Warning: 1, Info: 2, Verbose: 3 },
    PromptValue: { CREATE: "create", LOGIN: "login", NONE: "none" },
    PublicClientApplication,
  }
})

import {
  AuthError,
  BrowserAuthError,
  InteractionRequiredAuthError,
  LogLevel,
} from "@azure/msal-browser"
import { compareCodeUnits } from "../lib/compare"

let auth: typeof import("./authentication")
let authorizedFetch: typeof import("./authorized-fetch").authorizedFetch

const apiAddress = new URL("https://api.example/api/v1/account")

/** The access token `authorizedFetch` sends, or its failure. */
async function sentAccessToken(): Promise<string | null> {
  const send = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response())
  await authorizedFetch(apiAddress)
  const request = send.mock.lastCall?.[0] as Request
  return request.headers.get("Authorization")
}

describe("authentication", () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    vi.resetModules()
    auth = await import("./authentication")
    authorizedFetch = (await import("./authorized-fetch")).authorizedFetch
    mocks.instance.initialize.mockResolvedValue(undefined)
    mocks.instance.handleRedirectPromise.mockResolvedValue(null)
    mocks.instance.getActiveAccount.mockReturnValue(null)
    mocks.instance.getAllAccounts.mockReturnValue([])
    mocks.instance.clearCache.mockResolvedValue(undefined)
    localStorage.clear()
    sessionStorage.clear()
  })

  it("resolves the API scope only when it is accessed", () => {
    expect(auth.loginRequest.scopes).toEqual(["api://planner/access", "email"])
    expect(mocks.environment).toHaveBeenCalledWith("VITE_API_SCOPE")
  })

  it("initializes MSAL and restores a cached account", async () => {
    const cachedAccount = { homeAccountId: "cached" }
    mocks.instance.getAllAccounts.mockReturnValue([cachedAccount] as never)

    await expect(auth.initializeAuthentication()).resolves.toBe(mocks.instance)

    expect(mocks.instance.initialize).toHaveBeenCalledOnce()
    expect(mocks.instance.handleRedirectPromise).toHaveBeenCalledWith()
    expect(mocks.instance.setActiveAccount).toHaveBeenCalledWith(cachedAccount)

    const eventCallback = mocks.instance.addEventCallback.mock.calls[0]?.[0]
    const loggedInAccount = { homeAccountId: "login" }
    eventCallback({
      eventType: "login-success",
      payload: { account: loggedInAccount },
    })
    expect(mocks.instance.setActiveAccount).toHaveBeenCalledWith(
      loggedInAccount
    )
  })

  it("starts signed out instead of failing when the sign-in redirect returns an error", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const cancelled = new Error("access_denied: user cancelled")
    mocks.instance.handleRedirectPromise.mockRejectedValue(cancelled)

    await expect(auth.initializeAuthentication()).resolves.toBe(mocks.instance)

    expect(mocks.instance.setActiveAccount).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledWith(
      "[MSAL] sign-in redirect did not complete",
      cancelled
    )
    warn.mockRestore()
  })

  describe("a sign-in redirect that returns an error", () => {
    const hint = JSON.stringify({ homeAccountId: "h", username: "u@x.test" })

    beforeEach(() => {
      vi.spyOn(console, "warn").mockImplementation(() => {})
      localStorage.setItem("tp.auth.accountHint", hint)
    })

    it("records a deliberate cancel (access_denied) as cancelled, once", async () => {
      mocks.instance.handleRedirectPromise.mockRejectedValue(
        new AuthError("access_denied", "AADSTS50126 user cancelled")
      )

      await auth.initializeAuthentication()

      expect(auth.takeSignInRedirectFailure()).toBe("cancelled")
      expect(auth.takeSignInRedirectFailure()).toBeNull()
    })

    it("records any other server error as failed", async () => {
      mocks.instance.handleRedirectPromise.mockRejectedValue(
        new AuthError("invalid_request", "user not found")
      )

      await auth.initializeAuthentication()

      expect(auth.takeSignInRedirectFailure()).toBe("failed")
    })

    it("records nothing when the redirect resolves", async () => {
      await auth.initializeAuthentication()

      expect(auth.takeSignInRedirectFailure()).toBeNull()
    })

    it.each(["access_denied", "server_error"])(
      "after %s, clears the device's sign-in state and arms a fresh login",
      async (code) => {
        mocks.instance.handleRedirectPromise.mockRejectedValue(
          new AuthError(code, "message")
        )

        await expect(auth.initializeAuthentication()).resolves.toBe(
          mocks.instance
        )

        expect(mocks.instance.clearCache).toHaveBeenCalledOnce()
        expect(auth.readAccountHint()).toBeNull()
        expect(localStorage.getItem("tp.auth.freshLogin")).toBe("1")
        expect(mocks.instance.setActiveAccount).not.toHaveBeenCalled()
      }
    )

    it("still starts when clearing the cache fails", async () => {
      mocks.instance.handleRedirectPromise.mockRejectedValue(new Error("x"))
      mocks.instance.clearCache.mockRejectedValue(new Error("storage"))

      await expect(auth.initializeAuthentication()).resolves.toBe(
        mocks.instance
      )
      expect(localStorage.getItem("tp.auth.freshLogin")).toBe("1")
    })
  })

  describe("fresh login after a failed redirect", () => {
    const account = { homeAccountId: "a", username: "u@x.test" }
    const arm = () => localStorage.setItem("tp.auth.freshLogin", "1")
    const callback = () =>
      mocks.instance.addEventCallback.mock.calls[0]?.[0] as (
        event: unknown
      ) => void

    it("the login request asks for a fresh login only while armed", () => {
      expect({ ...auth.loginRequest }.prompt).toBeUndefined()
      arm()
      expect({ ...auth.loginRequest }.prompt).toBe("login")
      auth.forgetFreshLogin()
      expect({ ...auth.loginRequest }.prompt).toBeUndefined()
    })

    it("re-authentication of a cached account asks for a fresh login", async () => {
      arm()
      mocks.instance.getActiveAccount.mockReturnValue(account)
      await auth.initializeAuthentication()

      await auth.requestInteraction()

      expect(mocks.instance.acquireTokenRedirect).toHaveBeenCalledWith({
        account,
        scopes: ["api://planner/access", "email"],
        prompt: "login",
      })
    })

    it("sign-in without a cached account asks for a fresh login", async () => {
      arm()
      mocks.instance.loginRedirect.mockResolvedValue(undefined)
      await auth.initializeAuthentication()

      await auth.requestInteraction()

      expect(mocks.instance.loginRedirect).toHaveBeenCalledWith({
        scopes: ["api://planner/access", "email"],
        prompt: "login",
      })
    })

    it("a completed redirect sign-in ends it", async () => {
      arm()
      mocks.instance.handleRedirectPromise.mockResolvedValue({ account })

      await auth.initializeAuthentication()

      expect(localStorage.getItem("tp.auth.freshLogin")).toBeNull()
    })

    it.each(["login-success", "acquire-token-success"])(
      "a redirect %s event ends it",
      async (eventType) => {
        await auth.initializeAuthentication()
        arm()

        callback()({
          eventType,
          interactionType: "redirect",
          payload: { account },
        })

        expect(localStorage.getItem("tp.auth.freshLogin")).toBeNull()
      }
    )

    it.each(["login-success", "acquire-token-success"])(
      "a silent %s event leaves it armed",
      async (eventType) => {
        await auth.initializeAuthentication()
        arm()

        callback()({
          eventType,
          interactionType: "silent",
          payload: { account },
        })

        expect(localStorage.getItem("tp.auth.freshLogin")).toBe("1")
      }
    )
  })

  it("prefers the redirect account and configures logging", async () => {
    const redirectAccount = { homeAccountId: "redirect" }
    mocks.instance.handleRedirectPromise.mockResolvedValue({
      account: redirectAccount,
    })
    mocks.instance.getActiveAccount.mockReturnValue(redirectAccount)

    await auth.initializeAuthentication()

    expect(mocks.instance.setActiveAccount).toHaveBeenCalledWith(
      redirectAccount
    )
    const configuration = mocks.constructor.mock.calls.at(-1)?.[0] as {
      system: {
        loggerOptions: {
          loggerCallback: (
            level: number,
            message: string,
            containsPii: boolean
          ) => void
        }
      }
    }
    const logger = configuration.system.loggerOptions.loggerCallback
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined)
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined)
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined)
    const debug = vi.spyOn(console, "debug").mockImplementation(() => undefined)

    logger(LogLevel.Error, "error", false)
    logger(LogLevel.Warning, "warn", false)
    logger(LogLevel.Info, "info", false)
    logger(LogLevel.Verbose, "debug", false)
    logger(LogLevel.Error, "private", true)

    expect(error).toHaveBeenCalledWith("error")
    expect(warn).toHaveBeenCalledWith("warn")
    expect(info).toHaveBeenCalledWith("info")
    expect(debug).toHaveBeenCalledWith("debug")
    expect(error).not.toHaveBeenCalledWith("private")
  })

  it("acquires and redirects API tokens for the active account", async () => {
    const account = { homeAccountId: "active" }
    mocks.instance.getActiveAccount.mockReturnValue(account)
    mocks.instance.acquireTokenSilent.mockResolvedValue({
      accessToken: "token",
    })

    await auth.initializeAuthentication()

    await expect(sentAccessToken()).resolves.toBe("Bearer token")
    expect(mocks.instance.acquireTokenSilent).toHaveBeenCalledWith({
      account,
      scopes: ["api://planner/access", "email"],
    })

    await auth.requestInteraction()
    expect(mocks.instance.acquireTokenRedirect).toHaveBeenCalledWith({
      account,
      scopes: ["api://planner/access", "email"],
    })
  })

  describe("token cache and account hint", () => {
    it("keeps tokens on the device and leaves existing storage alone", async () => {
      localStorage.setItem("msal.token.keys.client-id", "[]")
      localStorage.setItem("theme", "dark")

      await auth.initializeAuthentication()

      const configuration = mocks.constructor.mock.calls.at(-1)?.[0] as {
        cache: { cacheLocation: string }
      }
      expect(configuration.cache.cacheLocation).toBe("localStorage")
      expect(localStorage.getItem("msal.token.keys.client-id")).toBe("[]")
      expect(localStorage.getItem("theme")).toBe("dark")
    })

    it("moves a sign-in that completed on the bare landing page on to Home", async () => {
      window.history.replaceState(null, "", "/")
      mocks.instance.handleRedirectPromise.mockResolvedValue({
        account: { homeAccountId: "home-id", username: "user@example.test" },
      })

      await auth.initializeAuthentication()

      expect(window.location.pathname).toBe("/home")
      window.history.replaceState(null, "", "/")
    })

    it("keeps the address when the sign-in completed anywhere else", async () => {
      window.history.replaceState(null, "", "/?next=%2Fplan%2Fgoals")
      mocks.instance.handleRedirectPromise.mockResolvedValue({
        account: { homeAccountId: "home-id", username: "user@example.test" },
      })

      await auth.initializeAuthentication()

      expect(`${window.location.pathname}${window.location.search}`).toBe(
        "/?next=%2Fplan%2Fgoals"
      )
      window.history.replaceState(null, "", "/")
    })

    it("keeps the bare landing page when no sign-in just completed", async () => {
      window.history.replaceState(null, "", "/")

      await auth.initializeAuthentication()

      expect(window.location.pathname).toBe("/")
    })

    it("stores only the account hint on sign-in, never a token, and forgets it on demand", async () => {
      const account = {
        homeAccountId: "home-id",
        username: "user@example.test",
        idToken: "secret-id-token",
      }
      mocks.instance.handleRedirectPromise.mockResolvedValue({
        account,
        accessToken: "secret-access-token",
      })

      await auth.initializeAuthentication()

      // The auth journal (steps and outcomes only) is the one other key written.
      expect(Object.keys(localStorage).toSorted(compareCodeUnits)).toEqual([
        "tp.auth.accountHint",
        "tp.auth.journal",
      ])
      expect(JSON.parse(localStorage.getItem("tp.auth.accountHint")!)).toEqual({
        homeAccountId: "home-id",
        username: "user@example.test",
        signInMethod: "email",
      })
      expect(Object.values(localStorage).join()).not.toMatch(/secret/)

      auth.forgetAccountHint()
      expect(auth.readAccountHint()).toBeNull()
    })
  })

  describe("requestInteraction", () => {
    it("starts one sign-in redirect however many callers ask at once", async () => {
      localStorage.setItem(
        "tp.auth.accountHint",
        JSON.stringify({ homeAccountId: "h", username: "user@example.test" })
      )
      mocks.instance.loginRedirect.mockResolvedValue(undefined)
      await auth.initializeAuthentication()

      await Promise.all([auth.requestInteraction(), auth.requestInteraction()])

      expect(mocks.instance.loginRedirect).toHaveBeenCalledExactlyOnceWith({
        scopes: ["api://planner/access", "email"],
        loginHint: "user@example.test",
      })
    })

    describe("for a Google account", () => {
      const googleAccount = {
        homeAccountId: "g",
        username: "e4e360d1-0535-41be-8587-beaac444f7ee@tacticusplanner.test",
        idTokenClaims: { idp: "google.com" },
      }

      it("shows the sign-in page instead of hinting the generated username, with no domain hint", async () => {
        mocks.instance.getActiveAccount.mockReturnValue(googleAccount)
        mocks.instance.loginRedirect.mockResolvedValue(undefined)
        await auth.initializeAuthentication()

        await auth.requestInteraction()

        expect(mocks.instance.acquireTokenRedirect).not.toHaveBeenCalled()
        // MSAL would otherwise attach the active account, and its username as login_hint.
        expect(mocks.instance.setActiveAccount).toHaveBeenLastCalledWith(null)
        expect(mocks.instance.loginRedirect).toHaveBeenCalledExactlyOnceWith({
          scopes: ["api://planner/access", "email"],
        })
      })

      it("puts the account back when the redirect cannot start", async () => {
        mocks.instance.getActiveAccount.mockReturnValue(googleAccount)
        mocks.instance.loginRedirect.mockRejectedValue(new Error("blocked"))
        await auth.initializeAuthentication()

        await expect(auth.requestInteraction()).rejects.toThrow("blocked")

        expect(mocks.instance.setActiveAccount).toHaveBeenLastCalledWith(
          googleAccount
        )
      })

      it("remembers the method in the hint and uses it once the tab holds no account", async () => {
        mocks.instance.handleRedirectPromise.mockResolvedValue({
          account: googleAccount,
        })
        mocks.instance.loginRedirect.mockResolvedValue(undefined)
        await auth.initializeAuthentication()
        expect(auth.readAccountHint()?.signInMethod).toBe("google")
        mocks.instance.getActiveAccount.mockReturnValue(null)

        await auth.requestInteraction()

        expect(mocks.instance.loginRedirect).toHaveBeenCalledExactlyOnceWith({
          scopes: ["api://planner/access", "email"],
        })
      })

      it("recognizes a hint stored before the method was recorded by its generated username", async () => {
        localStorage.setItem(
          "tp.auth.accountHint",
          JSON.stringify({
            homeAccountId: "g",
            username: googleAccount.username,
          })
        )
        mocks.instance.loginRedirect.mockResolvedValue(undefined)
        await auth.initializeAuthentication()

        await auth.requestInteraction()

        expect(mocks.instance.loginRedirect).toHaveBeenCalledExactlyOnceWith({
          scopes: ["api://planner/access", "email"],
        })
      })
    })

    it("lets a later caller retry when starting the redirect failed", async () => {
      mocks.instance.loginRedirect
        .mockRejectedValueOnce(new Error("popup blocked"))
        .mockResolvedValue(undefined)
      await auth.initializeAuthentication()

      await expect(auth.requestInteraction()).rejects.toThrow("popup blocked")
      await auth.requestInteraction()

      expect(mocks.instance.loginRedirect).toHaveBeenCalledTimes(2)
    })
  })

  it("recognizes interaction-required errors", () => {
    expect(
      auth.isInteractionRequired(
        new InteractionRequiredAuthError("interaction_required", "message")
      )
    ).toBe(true)
    expect(auth.isInteractionRequired(new Error("other"))).toBe(false)
  })

  it("caps the hidden sign-in frame wait below MSAL's 10s default", async () => {
    await auth.initializeAuthentication()

    const configuration = mocks.constructor.mock.calls.at(-1)?.[0] as {
      system: { iframeBridgeTimeout: number }
    }
    expect(configuration.system.iframeBridgeTimeout).toBe(
      auth.SILENT_FRAME_TIMEOUT_MS
    )
    expect(auth.SILENT_FRAME_TIMEOUT_MS).toBeLessThan(10_000)
  })

  it("treats a rejected refresh token (invalid_grant) as requiring interaction", () => {
    expect(
      auth.isInteractionRequired(new AuthError("invalid_grant", "message"))
    ).toBe(true)
    expect(
      auth.isInteractionRequired(new AuthError("network_error", "message"))
    ).toBe(false)
  })

  describe("acquireAccessToken after the app-load restore", () => {
    const account = { homeAccountId: "cached" }

    beforeEach(() => {
      mocks.instance.getActiveAccount.mockReturnValue(account)
    })

    it("waits for an in-flight restore instead of racing it", async () => {
      let finishRestore: (value: unknown) => void = () => undefined
      mocks.instance.acquireTokenSilent
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              finishRestore = resolve
            })
        )
        .mockResolvedValueOnce({ accessToken: "fresh" })
      await auth.initializeAuthentication()

      const restore = auth.attemptSilentSignIn(mocks.instance as never)
      const token = sentAccessToken()
      await Promise.resolve()
      expect(mocks.instance.acquireTokenSilent).toHaveBeenCalledTimes(1)

      finishRestore({ account })
      await expect(restore).resolves.toBe("success")
      await expect(token).resolves.toBe("Bearer fresh")
      expect(mocks.instance.acquireTokenSilent).toHaveBeenLastCalledWith({
        account,
        scopes: ["api://planner/access", "email"],
      })
    })

    it("skips the hidden frame once the restore has failed or is renewing, so the caller can redirect at once", async () => {
      const expired = new InteractionRequiredAuthError(
        "refresh_token_expired",
        "message"
      )
      mocks.instance.acquireTokenSilent.mockRejectedValue(expired)
      mocks.instance.ssoSilent.mockRejectedValue(
        new BrowserAuthError("timed_out", "correlation-id")
      )
      await auth.initializeAuthentication()

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("redirecting")
      await expect(sentAccessToken()).rejects.toBe(expired)
      expect(mocks.instance.acquireTokenSilent).toHaveBeenLastCalledWith({
        account,
        cacheLookupPolicy: 1,
        scopes: ["api://planner/access", "email"],
      })
      expect(mocks.instance.ssoSilent).toHaveBeenCalledOnce()
    })
  })

  it("treats a silent-iframe timeout as requiring interaction", () => {
    expect(
      auth.isInteractionRequired(
        new BrowserAuthError("timed_out", "correlation-id")
      )
    ).toBe(true)
    expect(
      auth.isInteractionRequired(
        new BrowserAuthError("popup_window_error", "correlation-id")
      )
    ).toBe(false)
  })

  describe("attemptSilentSignIn", () => {
    beforeEach(() => {
      // No usable cached token by default, so the IdP session check is what's exercised.
      mocks.instance.acquireTokenSilent.mockRejectedValue(
        new InteractionRequiredAuthError("refresh_token_expired", "message")
      )
    })

    it("restores from cached tokens without a hidden frame when they are usable", async () => {
      const cachedAccount = { homeAccountId: "cached" }
      mocks.instance.getAllAccounts.mockReturnValue([cachedAccount] as never)
      mocks.instance.acquireTokenSilent.mockResolvedValue({
        account: cachedAccount,
      })

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("success")
      expect(mocks.instance.acquireTokenSilent).toHaveBeenCalledWith({
        account: cachedAccount,
        cacheLookupPolicy: 1,
        scopes: ["api://planner/access", "email"],
      })
      expect(mocks.instance.ssoSilent).not.toHaveBeenCalled()
      expect(mocks.instance.setActiveAccount).toHaveBeenCalledWith(
        cachedAccount
      )
    })

    it("runs one hidden check with the account hint when the tab holds no account", async () => {
      localStorage.setItem(
        "tp.auth.accountHint",
        JSON.stringify({ homeAccountId: "h", username: "user@example.test" })
      )
      mocks.instance.getAllAccounts.mockReturnValue([])
      const restored = { homeAccountId: "h", username: "user@example.test" }
      mocks.instance.ssoSilent.mockResolvedValue({ account: restored })

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("success")
      expect(mocks.instance.ssoSilent).toHaveBeenCalledExactlyOnceWith({
        scopes: ["api://planner/access", "email"],
        loginHint: "user@example.test",
      })
      expect(mocks.instance.setActiveAccount).toHaveBeenCalledWith(restored)
    })

    it("does not call ssoSilent when there is no cached account and no hint", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([])

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("no-cached-account")
      expect(mocks.instance.ssoSilent).not.toHaveBeenCalled()
    })

    it("activates the restored account on success", async () => {
      const cachedAccount = { homeAccountId: "cached" }
      const restoredAccount = { homeAccountId: "restored" }
      mocks.instance.getAllAccounts.mockReturnValue([cachedAccount] as never)
      mocks.instance.ssoSilent.mockResolvedValue({ account: restoredAccount })

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("success")
      expect(mocks.instance.ssoSilent).toHaveBeenCalledWith({
        account: cachedAccount,
        scopes: ["api://planner/access", "email"],
      })
      expect(mocks.instance.setActiveAccount).toHaveBeenCalledWith(
        restoredAccount
      )
    })

    it("falls back to a quiet renewal, without logging, on an interaction-required error", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([
        { homeAccountId: "cached" },
      ] as never)
      mocks.instance.ssoSilent.mockRejectedValue(
        new InteractionRequiredAuthError("interaction_required", "message")
      )
      const error = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined)

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("redirecting")
      expect(error).not.toHaveBeenCalled()
    })

    it("falls back to a quiet renewal, without logging, on a silent-iframe timeout", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([
        { homeAccountId: "cached" },
      ] as never)
      mocks.instance.ssoSilent.mockRejectedValue(
        new BrowserAuthError("timed_out", "correlation-id")
      )
      const error = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined)

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("redirecting")
      expect(error).not.toHaveBeenCalled()
    })

    it("falls back to a quiet renewal but logs an unexpected error", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([
        { homeAccountId: "cached" },
      ] as never)
      mocks.instance.ssoSilent.mockRejectedValue(new Error("boom"))
      const error = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined)

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("redirecting")
      expect(error).toHaveBeenCalledWith(
        "[MSAL] silent sign-in failed unexpectedly",
        expect.any(Error)
      )
    })
  })

  describe("quiet renewal", () => {
    const emailAccount = { homeAccountId: "e", username: "user@example.test" }
    const googleAccount = {
      homeAccountId: "g",
      username: "e4e360d1-0535-41be-8587-beaac444f7ee@tacticusplanner.test",
      idTokenClaims: { idp: "google.com" },
    }

    beforeEach(() => {
      mocks.instance.acquireTokenSilent.mockRejectedValue(
        new InteractionRequiredAuthError("refresh_token_expired", "message")
      )
      mocks.instance.ssoSilent.mockRejectedValue(
        new InteractionRequiredAuthError("login_required", "message")
      )
      mocks.instance.acquireTokenRedirect.mockResolvedValue(undefined)
      mocks.instance.loginRedirect.mockResolvedValue(undefined)
    })

    it("renews a cached account with a top-level prompt=none redirect once the frame fails", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("redirecting")

      expect(mocks.instance.ssoSilent).toHaveBeenCalledOnce()
      expect(
        mocks.instance.acquireTokenRedirect
      ).toHaveBeenCalledExactlyOnceWith({
        account: emailAccount,
        scopes: ["api://planner/access", "email"],
        prompt: "none",
      })
      expect(
        Number(localStorage.getItem("tp.auth.quietRenewal"))
      ).toBeGreaterThan(0)
    })

    it.each([
      "no_network_connectivity",
      "post_request_failed",
      "endpoints_resolution_error",
    ])(
      "stops at the cached tokens when the identity provider cannot be reached (%s)",
      async (errorCode) => {
        mocks.instance.acquireTokenSilent.mockRejectedValue(
          new errors.BrowserAuthError(errorCode)
        )
        mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)

        await expect(
          auth.attemptSilentSignIn(mocks.instance as never)
        ).resolves.toBe("failed")

        expect(mocks.instance.ssoSilent).not.toHaveBeenCalled()
        expect(mocks.instance.acquireTokenRedirect).not.toHaveBeenCalled()
        expect(localStorage.getItem("tp.auth.quietRenewal")).toBeNull()
        expect(
          JSON.parse(localStorage.getItem("tp.auth.journal") ?? "[]")
        ).toMatchObject([
          { step: "restore_cache", outcome: "failed", errorCode },
        ])
      }
    )

    it("goes straight to the quiet renewal where the browser blocks the hidden frame", async () => {
      frames.blocked.mockReturnValue(true)
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("redirecting")

      expect(mocks.instance.ssoSilent).not.toHaveBeenCalled()
      expect(mocks.instance.acquireTokenRedirect).toHaveBeenCalledOnce()
      expect(
        JSON.parse(localStorage.getItem("tp.auth.journal") ?? "[]")
      ).toMatchObject([
        { step: "restore_cache", outcome: "failed" },
        { step: "restore_frame", outcome: "skipped", from: "account" },
        { step: "quiet_renewal_started", from: "account" },
      ])
      frames.blocked.mockReturnValue(false)
    })

    it("leaves the quiet renewal to another tab that is already redirecting", async () => {
      localStorage.setItem(
        "tp.auth.redirectLock",
        JSON.stringify({ tab: "other", at: Date.now() })
      )
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("redirecting")
      expect(mocks.instance.acquireTokenRedirect).not.toHaveBeenCalled()
      expect(localStorage.getItem("tp.auth.quietRenewal")).toBeNull()

      // The other tab comes back: this one reloads to pick up its tokens.
      localStorage.removeItem("tp.auth.redirectLock")
      await vi.waitFor(() => expect(pageReload).toHaveBeenCalledOnce(), {
        timeout: 2000,
      })
    })

    it("skips the hidden frame and the quiet renewal for a Google account", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([googleAccount] as never)

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("failed")

      // The API call that needs a token starts the interactive redirect instead.
      expect(mocks.instance.ssoSilent).not.toHaveBeenCalled()
      expect(mocks.instance.acquireTokenRedirect).not.toHaveBeenCalled()
      expect(mocks.instance.loginRedirect).not.toHaveBeenCalled()
      expect(localStorage.getItem("tp.auth.quietRenewal")).toBeNull()
    })

    it("skips them for a Google account whose cached claims lack idp", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([
        { homeAccountId: "g", username: googleAccount.username },
      ] as never)

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("failed")

      expect(mocks.instance.ssoSilent).not.toHaveBeenCalled()
      expect(mocks.instance.acquireTokenRedirect).not.toHaveBeenCalled()
    })

    it("skips them for a Google hint that recorded the email method", async () => {
      localStorage.setItem(
        "tp.auth.accountHint",
        JSON.stringify({
          homeAccountId: "g",
          username: googleAccount.username,
          signInMethod: "email",
        })
      )

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("failed")

      expect(mocks.instance.ssoSilent).not.toHaveBeenCalled()
      expect(mocks.instance.loginRedirect).not.toHaveBeenCalled()
    })

    it("skips them for a remembered Google hint too", async () => {
      localStorage.setItem(
        "tp.auth.accountHint",
        JSON.stringify({
          homeAccountId: "g",
          username: googleAccount.username,
          signInMethod: "google",
          sid: "session-1",
        })
      )

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("failed")

      expect(mocks.instance.ssoSilent).not.toHaveBeenCalled()
      expect(mocks.instance.loginRedirect).not.toHaveBeenCalled()
    })

    it("restores and renews with the remembered session id when the tab holds no account", async () => {
      localStorage.setItem(
        "tp.auth.accountHint",
        JSON.stringify({
          homeAccountId: "e",
          username: emailAccount.username,
          signInMethod: "email",
          sid: "session-1",
        })
      )

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("redirecting")

      expect(mocks.instance.ssoSilent).toHaveBeenCalledExactlyOnceWith({
        scopes: ["api://planner/access", "email"],
        sid: "session-1",
      })
      expect(mocks.instance.loginRedirect).toHaveBeenCalledExactlyOnceWith({
        scopes: ["api://planner/access", "email"],
        sid: "session-1",
        prompt: "none",
      })
    })

    it("restores and renews with the remembered login_hint claim first", async () => {
      localStorage.setItem(
        "tp.auth.accountHint",
        JSON.stringify({
          homeAccountId: "e",
          username: emailAccount.username,
          signInMethod: "email",
          loginHint: "opaque-hint",
          sid: "session-1",
        })
      )

      await auth.attemptSilentSignIn(mocks.instance as never)

      expect(mocks.instance.ssoSilent).toHaveBeenCalledExactlyOnceWith({
        scopes: ["api://planner/access", "email"],
        loginHint: "opaque-hint",
      })
      expect(mocks.instance.loginRedirect).toHaveBeenCalledExactlyOnceWith({
        scopes: ["api://planner/access", "email"],
        loginHint: "opaque-hint",
        prompt: "none",
      })
    })

    it("remembers the login_hint claim and session id from the ID token in the account hint", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([
        {
          ...googleAccount,
          idTokenClaims: { idp: "google.com", sid: "s-9", login_hint: "lh" },
        },
      ] as never)

      await auth.initializeAuthentication()

      expect(auth.readAccountHint()).toEqual({
        homeAccountId: "g",
        username: googleAccount.username,
        signInMethod: "google",
        loginHint: "lh",
        sid: "s-9",
      })
    })

    it("renews from the account hint when the tab holds no account", async () => {
      localStorage.setItem(
        "tp.auth.accountHint",
        JSON.stringify({ homeAccountId: "e", username: "user@example.test" })
      )

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("redirecting")

      expect(mocks.instance.loginRedirect).toHaveBeenCalledExactlyOnceWith({
        scopes: ["api://planner/access", "email"],
        loginHint: "user@example.test",
        prompt: "none",
      })
    })

    it("is not repeated while a recent attempt is cooling down", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)
      localStorage.setItem("tp.auth.quietRenewal", String(Date.now() - 60_000))

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("failed")

      expect(mocks.instance.ssoSilent).not.toHaveBeenCalled()
      expect(mocks.instance.acquireTokenRedirect).not.toHaveBeenCalled()
    })

    it("runs again once the cooldown has passed", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)
      localStorage.setItem(
        "tp.auth.quietRenewal",
        String(Date.now() - auth.QUIET_RENEWAL_COOLDOWN_MS - 1)
      )

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("redirecting")
    })

    it("is skipped while a fresh login is required", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)
      localStorage.setItem("tp.auth.freshLogin", "1")

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("failed")

      expect(mocks.instance.acquireTokenRedirect).not.toHaveBeenCalled()
    })

    it("fails the restore when the redirect cannot start", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)
      mocks.instance.acquireTokenRedirect.mockRejectedValueOnce(
        new Error("blocked")
      )
      vi.spyOn(console, "warn").mockImplementation(() => {})

      await expect(
        auth.attemptSilentSignIn(mocks.instance as never)
      ).resolves.toBe("failed")
    })

    it("is joined by a caller that asks for interaction meanwhile", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)
      await auth.initializeAuthentication()

      await auth.attemptSilentSignIn(mocks.instance as never)
      await auth.requestInteraction()

      expect(mocks.instance.acquireTokenRedirect).toHaveBeenCalledOnce()
    })

    it("comes back without a session quietly: no toast, no fresh login, nothing forgotten", async () => {
      const hint = JSON.stringify({ homeAccountId: "e", username: "u@x.test" })
      localStorage.setItem("tp.auth.accountHint", hint)
      localStorage.setItem("tp.auth.quietRenewal", String(Date.now() - 2000))
      mocks.instance.handleRedirectPromise.mockRejectedValue(
        new InteractionRequiredAuthError("login_required", "AADSTS50058")
      )

      await auth.initializeAuthentication()

      expect(auth.takeSignInRedirectFailure()).toBeNull()
      expect(mocks.instance.clearCache).not.toHaveBeenCalled()
      expect(localStorage.getItem("tp.auth.freshLogin")).toBeNull()
      expect(localStorage.getItem("tp.auth.accountHint")).toBe(hint)
      expect(localStorage.getItem("tp.auth.quietRenewal")).not.toBeNull()
    })

    it("comes back signed in on the page it left, the landing page included", async () => {
      window.history.replaceState(null, "", "/")
      localStorage.setItem("tp.auth.quietRenewal", String(Date.now() - 2000))
      mocks.instance.handleRedirectPromise.mockResolvedValue({
        account: emailAccount,
      })

      await auth.initializeAuthentication()

      expect(window.location.pathname).toBe("/")
      expect(mocks.instance.setActiveAccount).toHaveBeenCalledWith(emailAccount)
      expect(localStorage.getItem("tp.auth.quietRenewal")).toBeNull()
    })

    it("treats any other error on the way back as a failed sign-in", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {})
      localStorage.setItem("tp.auth.quietRenewal", String(Date.now() - 2000))
      mocks.instance.handleRedirectPromise.mockRejectedValue(
        new AuthError("server_error", "message")
      )

      await auth.initializeAuthentication()

      expect(auth.takeSignInRedirectFailure()).toBe("failed")
      expect(localStorage.getItem("tp.auth.quietRenewal")).toBeNull()
    })
  })

  describe("auth journal", () => {
    const emailAccount = { homeAccountId: "e", username: "user@example.test" }
    const journal = () =>
      JSON.parse(localStorage.getItem("tp.auth.journal") ?? "[]") as Record<
        string,
        unknown
      >[]

    beforeEach(() => {
      mocks.instance.acquireTokenSilent.mockRejectedValue(
        new InteractionRequiredAuthError("invalid_grant", "AADSTS700084")
      )
      mocks.instance.ssoSilent.mockRejectedValue(
        new BrowserAuthError("timed_out", "correlation-id")
      )
      mocks.instance.acquireTokenRedirect.mockResolvedValue(undefined)
      mocks.instance.loginRedirect.mockResolvedValue(undefined)
    })

    it("records each step of a failed quiet renewal and the automatic redirect after it", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)

      await auth.initializeAuthentication()
      await auth.attemptSilentSignIn(mocks.instance as never)

      expect(journal()).toMatchObject([
        {
          step: "restore_cache",
          outcome: "failed",
          errorCode: "invalid_grant:AADSTS700084",
        },
        {
          step: "restore_frame",
          outcome: "failed",
          errorCode: "timed_out",
          from: "account",
        },
        { step: "quiet_renewal_started", from: "account" },
      ])

      // The page the quiet renewal returns to.
      vi.resetModules()
      auth = await import("./authentication")
      authorizedFetch = (await import("./authorized-fetch")).authorizedFetch
      mocks.instance.handleRedirectPromise.mockRejectedValue(
        new InteractionRequiredAuthError(
          "login_required",
          "AADSTS50058: A silent sign-in request was sent but no user is signed in. Trace ID: x"
        )
      )
      await auth.initializeAuthentication()
      await auth.requestInteraction()

      const [, , , returned, started] = journal()
      expect(returned).toMatchObject({
        step: "quiet_renewal_returned",
        outcome: "no_session",
        errorCode: "login_required:AADSTS50058",
      })
      expect(started).toMatchObject({
        step: "interactive_redirect_started",
        trigger: "auto",
        method: "email",
        freshLogin: false,
      })
      expect(localStorage.getItem("tp.auth.journal")).not.toContain("Trace")
      expect(localStorage.getItem("tp.auth.journal")).not.toContain(
        emailAccount.username
      )
    })

    it("records a redirect whose response never arrived", async () => {
      sessionStorage.setItem("tp.auth.pendingRedirect", "interactive")

      await auth.initializeAuthentication()

      expect(journal()).toMatchObject([
        { step: "interactive_redirect_returned", outcome: "no_response" },
      ])
      expect(sessionStorage.getItem("tp.auth.pendingRedirect")).toBeNull()
    })

    it("records a completed interactive redirect", async () => {
      sessionStorage.setItem("tp.auth.pendingRedirect", "interactive")
      mocks.instance.handleRedirectPromise.mockResolvedValue({
        account: emailAccount,
      })

      await auth.initializeAuthentication()

      expect(journal()).toMatchObject([
        { step: "interactive_redirect_returned", outcome: "success" },
      ])
    })

    it("stamps a return step with the hint's sign-in method and how the page loaded", async () => {
      sessionStorage.setItem("tp.auth.pendingRedirect", "interactive")
      localStorage.setItem(
        "tp.auth.accountHint",
        JSON.stringify({
          homeAccountId: "g",
          username:
            "0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0@tenant.onmicrosoft.com",
          signInMethod: "google",
        })
      )
      const entries = vi
        .spyOn(performance, "getEntriesByType")
        .mockReturnValue([{ type: "reload" }] as never)

      await auth.initializeAuthentication()

      expect(journal()).toMatchObject([
        {
          step: "interactive_redirect_returned",
          outcome: "no_response",
          method: "google",
          navigation: "reload",
        },
      ])
      entries.mockRestore()
    })

    it("stamps a completed redirect with the signed-in account's method", async () => {
      sessionStorage.setItem("tp.auth.pendingRedirect", "interactive")
      mocks.instance.handleRedirectPromise.mockResolvedValue({
        account: emailAccount,
      })

      await auth.initializeAuthentication()

      expect(journal()).toMatchObject([
        {
          step: "interactive_redirect_returned",
          outcome: "success",
          method: "email",
        },
      ])
    })

    it("records nothing on an ordinary load", async () => {
      await auth.initializeAuthentication()

      expect(journal()).toEqual([])
    })

    it("records why a quiet renewal was skipped", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)
      localStorage.setItem("tp.auth.quietRenewal", String(Date.now() - 2000))

      await auth.initializeAuthentication()
      await auth.attemptSilentSignIn(mocks.instance as never)

      expect(journal().at(-1)).toMatchObject({
        step: "quiet_renewal_skipped",
        reason: "cooldown",
      })
    })
  })

  describe("loop guard", () => {
    const emailAccount = { homeAccountId: "e", username: "user@example.test" }
    const googleAccount = {
      homeAccountId: "g",
      username: "e4e360d1-0535-41be-8587-beaac444f7ee@tacticusplanner.test",
      idTokenClaims: { idp: "google.com" },
    }
    const journal = () =>
      JSON.parse(localStorage.getItem("tp.auth.journal") ?? "[]") as Record<
        string,
        unknown
      >[]

    beforeEach(() => {
      mocks.instance.acquireTokenSilent.mockRejectedValue(
        new InteractionRequiredAuthError("refresh_token_expired", "message")
      )
      mocks.instance.acquireTokenRedirect.mockResolvedValue(undefined)
      mocks.instance.loginRedirect.mockResolvedValue(undefined)
    })

    async function reload() {
      vi.resetModules()
      auth = await import("./authentication")
      authorizedFetch = (await import("./authorized-fetch")).authorizedFetch
      await auth.initializeAuthentication()
    }

    it("leaves an automatic redirect to another tab that is already redirecting", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([googleAccount] as never)
      localStorage.setItem(
        "tp.auth.redirectLock",
        JSON.stringify({ tab: "other", at: Date.now() })
      )
      await auth.initializeAuthentication()

      void auth.requestInteraction()
      await vi.waitFor(() =>
        expect(journal()).toContainEqual(
          expect.objectContaining({
            step: "interactive_redirect_skipped",
            reason: "other_tab",
          })
        )
      )
      expect(mocks.instance.loginRedirect).not.toHaveBeenCalled()
      // Not counted against the loop guard.
      expect(localStorage.getItem("tp.auth.autoRedirects")).toBeNull()

      localStorage.removeItem("tp.auth.redirectLock")
      await vi.waitFor(() => expect(pageReload).toHaveBeenCalledOnce(), {
        timeout: 2000,
      })
    })

    it("lets the page a redirect returns to release its lock", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)
      await auth.initializeAuthentication()
      await auth.requestInteraction()
      expect(localStorage.getItem("tp.auth.redirectLock")).not.toBeNull()

      await reload()

      expect(localStorage.getItem("tp.auth.redirectLock")).toBeNull()
    })

    it("keeps the quiet renewal cooldown when an automatic redirect starts", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)
      localStorage.setItem("tp.auth.quietRenewal", String(Date.now() - 2000))
      await auth.initializeAuthentication()

      await auth.requestInteraction()

      expect(localStorage.getItem("tp.auth.quietRenewal")).not.toBeNull()
    })

    it("reads an interactive response as interactive while the cooldown runs", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {})
      localStorage.setItem("tp.auth.quietRenewal", String(Date.now() - 2000))
      sessionStorage.setItem("tp.auth.pendingRedirect", "interactive")
      mocks.instance.handleRedirectPromise.mockRejectedValue(
        new AuthError("server_error", "message")
      )

      await auth.initializeAuthentication()

      expect(journal()).toMatchObject([
        { step: "interactive_redirect_returned", outcome: "failed" },
      ])
    })

    it("stops automatic redirects after three in ten minutes, and journals it", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {})
      mocks.instance.getAllAccounts.mockReturnValue([googleAccount] as never)
      await auth.initializeAuthentication()

      for (let attempt = 0; attempt < auth.MAX_AUTO_REDIRECTS; attempt++) {
        await auth.requestInteraction()
        await reload()
      }

      await expect(auth.requestInteraction()).rejects.toThrow(
        "Automatic sign-in redirects paused"
      )
      expect(mocks.instance.loginRedirect).toHaveBeenCalledTimes(
        auth.MAX_AUTO_REDIRECTS
      )
      expect(journal().at(-1)).toMatchObject({
        step: "interactive_redirect_skipped",
        reason: "loop_guard",
        method: "google",
      })
    })

    it("allows automatic redirects again after a completed redirect sign-in", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([emailAccount] as never)
      localStorage.setItem(
        "tp.auth.autoRedirects",
        JSON.stringify([Date.now(), Date.now(), Date.now()])
      )
      mocks.instance.handleRedirectPromise.mockResolvedValueOnce({
        account: emailAccount,
      })

      await auth.initializeAuthentication()

      await expect(auth.requestInteraction()).resolves.toBeUndefined()
    })

    it("stamps the account's sign-in method on the page load's steps", async () => {
      mocks.instance.getAllAccounts.mockReturnValue([googleAccount] as never)
      await auth.initializeAuthentication()

      await auth.attemptSilentSignIn(mocks.instance as never)

      expect(journal()).toMatchObject([
        { step: "restore_cache", outcome: "failed", method: "google" },
        { step: "quiet_renewal_skipped", reason: "google", method: "google" },
      ])
    })
  })
})
