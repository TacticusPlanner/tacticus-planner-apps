import { MutationObserver, QueryClient } from "@tanstack/react-query"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const requestInteraction = vi.hoisted(() => vi.fn())
vi.mock("./authentication", () => ({ requestInteraction }))

import { setLeavingPage } from "./leaving-page"
import { SessionEndedError } from "./session-api"
import { watchEndedSession } from "./watch-ended-session"

describe("watchEndedSession", () => {
  let queryClient: QueryClient
  let stop: () => void

  const failQuery = (error: Error) =>
    queryClient
      .query({ queryKey: ["goals"], queryFn: () => Promise.reject(error) })
      .catch(() => {})

  beforeEach(() => {
    requestInteraction.mockReset().mockResolvedValue(undefined)
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    stop = watchEndedSession(queryClient)
  })
  afterEach(() => stop())

  it("signs in again when a query finds the session ended", async () => {
    await failQuery(new SessionEndedError())

    expect(requestInteraction).toHaveBeenCalledOnce()
  })

  it("signs in again when saving finds the session ended", async () => {
    const save = new MutationObserver(queryClient, {
      mutationFn: () => Promise.reject(new SessionEndedError()),
    })
    await save.mutate().catch(() => {})

    expect(requestInteraction).toHaveBeenCalledOnce()
  })

  it("leaves other errors to the page", async () => {
    await failQuery(new Error("boom"))

    expect(requestInteraction).not.toHaveBeenCalled()
  })

  it("does nothing while the player is signing out", async () => {
    setLeavingPage(true)
    await failQuery(new SessionEndedError())

    expect(requestInteraction).not.toHaveBeenCalled()
  })
})
