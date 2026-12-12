// @vitest-environment jsdom
// jsdom for Web Storage: the reset must leave the MSAL cache in it untouched.
import { describe, expect, it, vi } from "vitest"
import {
  catalogDbName,
  hasCompleteGameCatalogCache,
} from "@workspace/game-catalog"
import {
  hasCompletePlayerDataCache,
  playerDataDbName,
} from "@workspace/player-data"

import { resetLocalData } from "./reset-local-data"

function openDb(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.addEventListener("upgradeneeded", () => {
      request.result.createObjectStore("rows")
    })
    request.addEventListener("success", () => resolve(request.result))
    request.addEventListener("error", () =>
      reject(request.error ?? new Error(`Couldn't open ${name}`))
    )
  })
}

async function databaseNames(): Promise<string[]> {
  const databases = await indexedDB.databases()
  return databases.flatMap((db) => (db.name ? [db.name] : []))
}

/** A factory whose delete requests never answer, or throw, for the bounded-wait paths. */
function silentFactory(mode: "silent" | "throws"): IDBFactory {
  return {
    deleteDatabase: () => {
      if (mode === "throws") throw new DOMException("denied", "SecurityError")
      return new EventTarget() as IDBOpenDBRequest
    },
  } as unknown as IDBFactory
}

describe("resetLocalData", () => {
  it("deletes both databases after closing this tab's connections", async () => {
    const names = ["reset-test-a", "reset-test-b"]
    const connections = await Promise.all(names.map(openDb))
    const closeConnections = vi.fn(() => {
      for (const connection of connections) connection.close()
    })

    const outcome = await resetLocalData({
      closeConnections,
      databaseNames: names,
    })

    expect(outcome).toEqual({ status: "deleted" })
    expect(closeConnections).toHaveBeenCalledOnce()
    const remaining = await databaseNames()
    expect(remaining).not.toContain("reset-test-a")
    expect(remaining).not.toContain("reset-test-b")
  })

  it("reports a delete another tab blocks without waiting for it, and finishes once it closes", async () => {
    // Another tab's connection that ignores versionchange (an old build, a frozen tab).
    const otherTab = await openDb("reset-test-blocked")

    const outcome = await resetLocalData({
      closeConnections: () => {},
      databaseNames: ["reset-test-blocked"],
      timeoutMs: 60_000,
    })

    expect(outcome.status).toBe("blocked")
    if (outcome.status === "deleted") throw new Error("expected blocked")
    expect(await databaseNames()).toContain("reset-test-blocked")

    otherTab.close()
    await outcome.finished
    expect(await databaseNames()).not.toContain("reset-test-blocked")
  })

  it("gives up after the timeout when the browser never answers", async () => {
    vi.useFakeTimers()
    try {
      const pending = resetLocalData({
        indexedDB: silentFactory("silent"),
        closeConnections: () => {},
        databaseNames: ["never-answers"],
        timeoutMs: 8000,
      })
      await vi.advanceTimersByTimeAsync(8000)
      await expect(pending).resolves.toMatchObject({ status: "stuck" })
    } finally {
      vi.useRealTimers()
    }
  })

  it("reports stuck instead of throwing when the browser refuses the delete", async () => {
    await expect(
      resetLocalData({
        indexedDB: silentFactory("throws"),
        closeConnections: () => {
          throw new Error("close failed")
        },
        databaseNames: ["refused"],
      })
    ).resolves.toMatchObject({ status: "stuck" })
  })

  it("leaves Web Storage alone, so the MSAL sign-in cache and preferences survive", async () => {
    localStorage.setItem("msal.account.keys", '["home-account"]')
    localStorage.setItem("tp.user.dailies.hse.progress", "{}")
    sessionStorage.setItem("msal.token.keys.client", "{}")

    await resetLocalData({
      closeConnections: () => {},
      databaseNames: ["reset-test-storage"],
    })

    expect(localStorage.getItem("msal.account.keys")).toBe('["home-account"]')
    expect(localStorage.getItem("tp.user.dailies.hse.progress")).toBe("{}")
    expect(sessionStorage.getItem("msal.token.keys.client")).toBe("{}")
  })

  // Last: it closes the app's real database instances for good.
  it("by default closes and deletes the app's player-data and game-catalog databases", async () => {
    // Opens both through the packages, as the app does.
    await hasCompletePlayerDataCache()
    await hasCompleteGameCatalogCache()
    expect(await databaseNames()).toEqual(
      expect.arrayContaining([playerDataDbName, catalogDbName])
    )

    const outcome = await resetLocalData()

    expect(outcome).toEqual({ status: "deleted" })
    const remaining = await databaseNames()
    expect(remaining).not.toContain(playerDataDbName)
    expect(remaining).not.toContain(catalogDbName)
  })
})
