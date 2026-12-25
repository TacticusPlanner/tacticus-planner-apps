// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"

import { seedGameCatalog, seedPlayerData } from "@/test/seed"

function at<T>(xs: readonly T[] | undefined, index: number): T {
  const value = xs?.[index]
  if (value === undefined) throw new Error(`expected an item at index ${index}`)
  return value
}

const forgetAccountHint = vi.fn()
const forgetFreshLogin = vi.fn()
vi.mock("./authentication", () => ({
  forgetAccountHint: () => forgetAccountHint(),
  forgetFreshLogin: () => forgetFreshLogin(),
  forgetQuietRenewal: () => undefined,
  forgetAutoRedirects: () => undefined,
}))

const endSession = vi.hoisted(() => vi.fn())
vi.mock("./session-api", () => ({ endSession }))
const openPage = vi.hoisted(() => vi.fn())
vi.mock("./redirect-lock", () => ({ openPage }))

import * as playerData from "@workspace/player-data"

import { isLeavingPage, setLeavingPage } from "./leaving-page"
import {
  forgetSessionAccount,
  readSessionAccount,
  rememberSessionAccount,
} from "./session"
import { signOut } from "./sign-out"

const databaseNames = async () =>
  (await indexedDB.databases()).map((database) => database.name)

describe("signOut", () => {
  beforeEach(() => {
    setLeavingPage(false)
    forgetAccountHint.mockClear()
    forgetFreshLogin.mockClear()
  })

  it("deletes the player-data database before redirecting, and keeps the public game catalog", async () => {
    await seedGameCatalog({ characters: [{ id: "ultraCalgar" }] })
    await seedPlayerData({ characters: [{ unitId: "ultraCalgar" }] })
    expect(await databaseNames()).toEqual(
      expect.arrayContaining([
        "tacticus-planner-game-catalog",
        "tacticus-planner-player-data",
      ])
    )

    const account = { homeAccountId: "account-1" }
    let databasesAtRedirect: (string | undefined)[] = []
    const logoutRedirect = vi.fn(async () => {
      databasesAtRedirect = await databaseNames()
    })
    const instance = { getAllAccounts: () => [account], logoutRedirect }

    await signOut(instance as never, account.homeAccountId)

    expect(logoutRedirect).toHaveBeenCalledWith({ account })
    expect(databasesAtRedirect).toContain("tacticus-planner-game-catalog")
    expect(databasesAtRedirect).not.toContain("tacticus-planner-player-data")
  })

  it("removes the account's own localStorage keys and keeps device preferences", async () => {
    localStorage.setItem("tp.user.v1Import.pendingMaterialSteps", "[]")
    localStorage.setItem("tp.user.dailies.hse.progress", "{}")
    localStorage.setItem("theme", "dark")
    const instance = {
      getAllAccounts: () => [],
      logoutRedirect: vi.fn().mockResolvedValue(undefined),
    }

    await signOut(instance as never, "account-1")

    expect(
      localStorage.getItem("tp.user.v1Import.pendingMaterialSteps")
    ).toBeNull()
    expect(localStorage.getItem("tp.user.dailies.hse.progress")).toBeNull()
    expect(localStorage.getItem("theme")).toBe("dark")
  })

  it("disarms the fresh-login prompt before redirecting, so a later account starts clean", async () => {
    const logoutRedirect = vi.fn().mockResolvedValue(undefined)
    const instance = { getAllAccounts: () => [], logoutRedirect }

    await signOut(instance as never, "account-1")

    expect(forgetFreshLogin).toHaveBeenCalledOnce()
    expect(forgetFreshLogin.mock.invocationCallOrder[0]).toBeLessThan(
      at(logoutRedirect.mock.invocationCallOrder, 0)
    )
  })

  it("removes the device's account hint before redirecting", async () => {
    const logoutRedirect = vi.fn().mockResolvedValue(undefined)
    const instance = { getAllAccounts: () => [], logoutRedirect }

    await signOut(instance as never, "account-1")

    expect(forgetAccountHint).toHaveBeenCalledOnce()
    expect(forgetAccountHint.mock.invocationCallOrder[0]).toBeLessThan(
      at(logoutRedirect.mock.invocationCallOrder, 0)
    )
  })

  describe("with a session", () => {
    const logoutRedirect = vi.fn()
    const instance = { getAllAccounts: () => [], logoutRedirect }

    beforeEach(() => {
      endSession.mockReset()
      openPage.mockReset()
      logoutRedirect.mockReset()
      forgetSessionAccount()
      rememberSessionAccount({
        id: "oid.tid",
        objectId: "oid",
        username: "player@example.com",
        email: "player@example.com",
        method: "email",
      })
      localStorage.setItem("tp.user.dailies.hse.progress", "{}")
    })

    it("holds the page from the start, so it can't react to the account going away", async () => {
      let leavingDuringRequest = false
      endSession.mockImplementation(async () => {
        leavingDuringRequest = isLeavingPage()
        return null
      })

      await signOut(instance as never, "oid.tid")

      expect(leavingDuringRequest).toBe(true)
      expect(isLeavingPage()).toBe(true)
    })

    it("still leaves when the local copy can't be deleted", async () => {
      vi.spyOn(playerData, "deletePlayerDataDb").mockRejectedValueOnce(
        new Error("blocked")
      )
      vi.spyOn(console, "error").mockImplementationOnce(() => {})
      endSession.mockResolvedValue("https://issuer.example/logout")

      await signOut(instance as never, "oid.tid")

      expect(readSessionAccount()).toBeNull()
      expect(forgetAccountHint).toHaveBeenCalledOnce()
      expect(openPage).toHaveBeenCalledWith("https://issuer.example/logout")
    })

    it("ends it at the API, forgets the account and leaves for the provider's sign-out", async () => {
      endSession.mockResolvedValue("https://issuer.example/logout")

      await signOut(instance as never, "oid.tid")

      expect(readSessionAccount()).toBeNull()
      expect(localStorage.getItem("tp.auth.session")).toBeNull()
      expect(localStorage.getItem("tp.user.dailies.hse.progress")).toBeNull()
      expect(openPage).toHaveBeenCalledWith("https://issuer.example/logout")
      expect(logoutRedirect).not.toHaveBeenCalled()
    })

    it("leaves all the same when the session had already ended", async () => {
      vi.spyOn(console, "warn").mockImplementationOnce(() => {})
      endSession.mockRejectedValue(new TypeError("Failed to fetch"))

      await signOut(instance as never, "oid.tid", { sessionEnded: true })

      expect(readSessionAccount()).toBeNull()
      expect(localStorage.getItem("tp.user.dailies.hse.progress")).toBeNull()
      expect(openPage).toHaveBeenCalledWith("/")
    })

    it("stays signed in with its data when the API can't be reached", async () => {
      endSession.mockRejectedValue(new TypeError("Failed to fetch"))

      await expect(signOut(instance as never, "oid.tid")).rejects.toThrow()

      expect(readSessionAccount()).not.toBeNull()
      expect(localStorage.getItem("tp.user.dailies.hse.progress")).toBe("{}")
      expect(openPage).not.toHaveBeenCalled()
      expect(isLeavingPage()).toBe(false)
    })
  })
})
