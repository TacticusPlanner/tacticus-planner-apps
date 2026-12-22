// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { AccountInfo } from "@azure/msal-browser"

const msal = vi.hoisted(() => ({
  acquireTokenRedirect: vi.fn(),
  acquireTokenSilent: vi.fn(),
  addEventCallback: vi.fn(),
  clearCache: vi.fn(),
  getActiveAccount: vi.fn((): unknown => null),
  getAllAccounts: vi.fn((): unknown[] => []),
  handleRedirectPromise: vi.fn(),
  initialize: vi.fn(),
  loginRedirect: vi.fn(),
  setActiveAccount: vi.fn(),
  ssoSilent: vi.fn(),
}))
vi.mock("@azure/msal-browser", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@azure/msal-browser")>()),
  PublicClientApplication: vi.fn(function () {
    return msal
  }),
}))

const openPage = vi.hoisted(() => vi.fn())
const reloadPage = vi.hoisted(() => vi.fn())
vi.mock("./redirect-lock", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./redirect-lock")>()),
  openPage,
  reloadPage,
}))

vi.mock("../config/environment", () => ({
  getRequiredEnvironmentValue: (name: string) =>
    name === "VITE_API_BASE_URL"
      ? "https://api.example"
      : "https://tenant.ciamlogin.com/tenant",
}))

const sessionDto = {
  accountId: "oid.tid",
  objectId: "oid",
  username: "player@example.com",
  email: "player@example.com",
  signInMethod: "Email",
}
const account = {
  id: "oid.tid",
  objectId: "oid",
  username: "player@example.com",
  email: "player@example.com",
  method: "email",
}

type Api = {
  flags?: string[] | "down"
  session?: typeof sessionDto | null | "down"
  status?: number
}

/** Answers the API's routes; every request made is returned, oldest first. */
function stubApi({ flags = ["SignInSessions"], session, status = 200 }: Api) {
  const requests: Request[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const request = new Request(input, init)
    requests.push(request)
    const { pathname } = new URL(request.url)
    if (pathname === "/api/v1/feature-flags") {
      if (flags === "down") throw new TypeError("Failed to fetch")
      return Response.json({ enabled: flags })
    }
    if (pathname === "/api/v1/auth/session") {
      if (session === "down") throw new TypeError("Failed to fetch")
      return Response.json({ session: session ?? null })
    }
    return Response.json({}, { status })
  })
  return requests
}

let auth: typeof import("./authentication")
let authorizedFetch: typeof import("./authorized-fetch").authorizedFetch
let session: typeof import("./session")
let journal: typeof import("./auth-journal")

let pageListeners = new AbortController()
const listen = window.addEventListener.bind(window)

/** Loads the app at `path`, as a new page load would; `returning` from a sign-in this tab left for. */
async function load(path: string, returning?: "interactive" | "quiet") {
  window.history.replaceState(null, "", path)
  vi.resetModules()
  auth = await import("./authentication")
  authorizedFetch = (await import("./authorized-fetch")).authorizedFetch
  session = await import("./session")
  journal = await import("./auth-journal")
  if (returning) journal.markRedirectPending(returning)
  // Every load shares this window: without this, earlier pages would still be listening.
  pageListeners.abort()
  pageListeners = new AbortController()
  const { signal } = pageListeners
  vi.spyOn(window, "addEventListener").mockImplementation(
    (type: string, listener: EventListenerOrEventListenerObject) =>
      listen(type, listener, { signal })
  )
  await auth.initializeAuthentication()
}

const leftFor = () => {
  const url = new URL(String(openPage.mock.lastCall?.[0]))
  return {
    address: `${url.origin}${url.pathname}`,
    ...Object.fromEntries(url.searchParams),
  }
}

const googleAccount = {
  homeAccountId: "g.tid",
  localAccountId: "g",
  username: "0f8c2c51-6a2e-4b7a-9d3e-1c2b3a4d5e6f@tenant.example",
} as AccountInfo
const emailAccount = {
  homeAccountId: "oid.tid",
  localAccountId: "oid",
  username: "player@example.com",
} as AccountInfo

function signedInWithMsal(value: AccountInfo) {
  msal.getActiveAccount.mockReturnValue(value)
  msal.getAllAccounts.mockReturnValue([value])
}

describe("signing in through the API", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    msal.getActiveAccount.mockReturnValue(null)
    msal.getAllAccounts.mockReturnValue([])
    msal.handleRedirectPromise.mockResolvedValue(null)
    msal.clearCache.mockResolvedValue(undefined)
    vi.spyOn(console, "warn").mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  describe("the return", () => {
    it("signs in, cleans the address and drops the browser's own tokens", async () => {
      const requests = stubApi({ session: sessionDto })
      await load("/plan/goals?tab=one&signIn=success#top", "interactive")

      expect(window.location.href).toContain("/plan/goals?tab=one#top")
      expect(session.readSessionAccount()).toEqual(account)
      expect(msal.clearCache).toHaveBeenCalled()
      expect(requests[0]?.credentials).toBe("include")
      expect(requests[0]?.headers.get("X-Planner-Session")).toBe("1")
      expect(auth.takeSignInRedirectFailure()).toBeNull()
      expect(journal.takeAuthJournal()).toMatchObject([
        {
          step: "interactive_redirect_returned",
          outcome: "success",
          method: "email",
          via: "session",
        },
      ])
    })

    it("is known before the browser's own tokens go, so other tabs always have an account", async () => {
      stubApi({ session: sessionDto })
      let storedMeanwhile: string | null = null
      msal.clearCache.mockImplementation(async () => {
        storedMeanwhile = localStorage.getItem("tp.auth.session")
      })

      await load("/home?signIn=success", "interactive")

      expect(storedMeanwhile).toBe(JSON.stringify(account))
    })

    it("is remembered by the next load, without a request", async () => {
      stubApi({ session: sessionDto })
      await load("/home?signIn=success", "interactive")
      const requests = stubApi({})
      await load("/home")

      expect(session.readSessionAccount()).toEqual(account)
      expect(auth.getSignedInAccountId(msal as never)).toBe("oid.tid")
      expect(requests).toHaveLength(0)
    })

    it("lands signed out and quiet after a cancel, and asks for a fresh login next time", async () => {
      stubApi({})
      await load(
        "/home?signIn=cancelled&signInCode=access_denied:AADSTS65004",
        "interactive"
      )

      expect(window.location.search).toBe("")
      expect(session.readSessionAccount()).toBeNull()
      expect(auth.takeSignInRedirectFailure()).toBe("cancelled")
      expect(auth.loginRequest.prompt).toBe("login")
      expect(journal.takeAuthJournal()).toMatchObject([
        { outcome: "cancelled", errorCode: "access_denied:AADSTS65004" },
      ])
    })

    it.each<[string, Api, string]>([
      ["the API reports a failure", {}, "failed"],
      ["the session can't be read", { session: "down" }, "success"],
      ["the browser kept no cookie", { session: null }, "success"],
    ])("fails once when %s", async (_, api, outcome) => {
      stubApi(api)
      await load(`/home?signIn=${outcome}`, "interactive")

      expect(session.readSessionAccount()).toBeNull()
      expect(auth.takeSignInRedirectFailure()).toBe("failed")
      expect(auth.takeSignInRedirectFailure()).toBeNull()
    })

    describe("when no sign-in left this tab", () => {
      it.each(["failed", "cancelled", "no_session", "success"])(
        "signs nobody out for %s",
        async (outcome) => {
          stubApi({ session: sessionDto })
          await load("/home?signIn=success", "interactive")
          msal.clearCache.mockClear()
          stubApi({ session: null })
          await load(`/plan/goals?signIn=${outcome}`)

          expect(window.location.search).toBe("")
          expect(session.readSessionAccount()).toEqual(account)
          expect(auth.hasAccountHint()).toBe(true)
          expect(msal.clearCache).not.toHaveBeenCalled()
          expect(auth.loginRequest.prompt).toBeUndefined()
          expect(auth.takeSignInRedirectFailure()).toBeNull()
        }
      )

      it("takes up a session the API confirms", async () => {
        stubApi({ session: sessionDto })
        await load("/home?signIn=success")

        expect(session.readSessionAccount()).toEqual(account)
      })
    })

    it("ignores a value it does not know", async () => {
      stubApi({})
      await load("/home?signIn=maybe")

      expect(window.location.search).toBe("?signIn=maybe")
      expect(auth.takeSignInRedirectFailure()).toBeNull()
    })
  })

  describe("a request", () => {
    it("carries the cookie and header, and no token", async () => {
      stubApi({ session: sessionDto })
      await load("/home?signIn=success", "interactive")
      const requests = stubApi({})

      await authorizedFetch(
        new Request("https://api.example/api/v1/goals", {
          method: "POST",
          body: "{}",
        })
      )

      expect(requests[0]?.credentials).toBe("include")
      expect(requests[0]?.headers.get("X-Planner-Session")).toBe("1")
      expect(requests[0]?.headers.has("Authorization")).toBe(false)
      await expect(requests[0]?.text()).resolves.toBe("{}")
      expect(msal.acquireTokenSilent).not.toHaveBeenCalled()
    })

    it("answered 401 needs a new sign-in, which returns to the same page", async () => {
      stubApi({ session: sessionDto })
      await load("/plan/goals?tab=one&signIn=success", "interactive")
      stubApi({ status: 401 })

      const failure = await authorizedFetch(
        new URL("https://api.example/api/v1/account")
      ).catch((error: unknown) => error)
      expect(auth.isInteractionRequired(failure)).toBe(true)
      await auth.requestInteraction()

      expect(leftFor()).toEqual({
        address: "https://api.example/api/v1/auth/login",
        returnPath: "/plan/goals?tab=one",
        loginHint: "player@example.com",
      })
    })
  })

  describe("re-authentication", () => {
    it("goes through the API for an account whose tokens expired, with no hint for Google", async () => {
      signedInWithMsal(googleAccount)
      stubApi({})
      await load("/dailies/raids")

      await auth.requestInteraction()

      expect(leftFor()).toEqual({
        address: "https://api.example/api/v1/auth/login",
        returnPath: "/dailies/raids",
      })
      expect(msal.loginRedirect).not.toHaveBeenCalled()
    })

    it.each<[string, Api]>([
      ["is off", { flags: [] }],
      ["can't be read", { flags: "down" }],
    ])("stays in the browser while the flag %s", async (_, api) => {
      signedInWithMsal(emailAccount)
      stubApi(api)
      await load("/home")

      await auth.requestInteraction()

      expect(openPage).not.toHaveBeenCalled()
      expect(msal.acquireTokenRedirect).toHaveBeenCalledOnce()
    })

    it("renews quietly through the API, and a missing session is not an error", async () => {
      signedInWithMsal(emailAccount)
      msal.acquireTokenSilent.mockRejectedValue(new Error("expired"))
      msal.ssoSilent.mockRejectedValue(new Error("no frame"))
      vi.spyOn(console, "error").mockImplementation(() => {})
      stubApi({})
      await load("/home")

      await expect(auth.attemptSilentSignIn(msal as never)).resolves.toBe(
        "redirecting"
      )
      expect(leftFor()).toMatchObject({
        prompt: "none",
        loginHint: "player@example.com",
      })

      await load("/home?signIn=no_session&signInCode=login_required", "quiet")
      expect(auth.takeSignInRedirectFailure()).toBeNull()
      expect(msal.clearCache).not.toHaveBeenCalled()
      // The cooldown is running: no second renewal.
      await expect(auth.attemptSilentSignIn(msal as never)).resolves.toBe(
        "failed"
      )
    })
  })

  describe("a page restored by the Back button", () => {
    const restore = () =>
      window.dispatchEvent(
        Object.assign(new Event("pageshow"), { persisted: true })
      )

    it("starts over when a sign-in had left it", async () => {
      stubApi({})
      await load("/home")
      await auth.requestInteraction()
      restore()

      expect(reloadPage).toHaveBeenCalled()
      // The reloaded page must not take itself for the return of that sign-in.
      expect(journal.takePendingRedirect()).toBeNull()
    })

    it("carries on when the player had only followed a link", async () => {
      stubApi({})
      await load("/home")
      restore()

      expect(reloadPage).not.toHaveBeenCalled()
    })
  })
})
