import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import { setTestAuth, testAccount } from "@/test/auth"

import { forgetSessionAccount, rememberSessionAccount } from "./session"
import type { SignedInAccount } from "./account-identity"
import { useIsAuthenticated, useSignedInAccount } from "./use-signed-in-account"

const account: SignedInAccount = {
  id: "oid.tid",
  objectId: "oid",
  username: "player@example.com",
  email: "player@example.com",
  method: "email",
}

const useAuth = () => ({
  authenticated: useIsAuthenticated(),
  account: useSignedInAccount(),
})

/** What another tab's write looks like here. */
function otherTabStores(value: SignedInAccount | null) {
  if (value) localStorage.setItem("tp.auth.session", JSON.stringify(value))
  else localStorage.removeItem("tp.auth.session")
  window.dispatchEvent(new StorageEvent("storage", { key: "tp.auth.session" }))
}

describe("the signed-in account", () => {
  beforeEach(() => {
    localStorage.clear()
    forgetSessionAccount()
  })

  it("is nobody without a session or an MSAL account", () => {
    const { result } = renderHook(useAuth)

    expect(result.current).toEqual({ authenticated: false, account: null })
  })

  it("is MSAL's account without a session", () => {
    setTestAuth({ authenticated: true })
    const { result } = renderHook(useAuth)

    expect(result.current).toMatchObject({
      authenticated: true,
      account: { id: testAccount.homeAccountId },
    })
  })

  it("is the session's account when there is one", () => {
    setTestAuth({ authenticated: true })
    const { result } = renderHook(useAuth)

    act(() => rememberSessionAccount(account))

    expect(result.current).toEqual({ authenticated: true, account })
  })

  it("follows another tab signing in and out", () => {
    const { result } = renderHook(useAuth)

    act(() => otherTabStores(account))
    expect(result.current.account).toEqual(account)

    act(() => otherTabStores(null))
    expect(result.current.authenticated).toBe(false)
  })
})
