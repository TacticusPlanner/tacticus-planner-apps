import { useSyncExternalStore } from "react"

import { safeStorage, storageKeys } from "../lib"

import type { SignedInAccount } from "./account-identity"
import { reloadPage } from "./redirect-lock"

/**
 * The account signed in with the API's session cookie (spec: sign-in-sessions). The cookie itself is
 * out of reach of the page; this record of whose it is lets the app open signed in at once, also
 * offline. It holds no secret. A stale record is harmless: the first API call answers 401 and the
 * player signs in again. Without a record, the player is signed in with MSAL's tokens or not at all.
 */
const SESSION_KEY = storageKeys.authSession

function parseAccount(raw: string | null): SignedInAccount | null {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<SignedInAccount> | null
    return typeof value?.id === "string" &&
      typeof value.objectId === "string" &&
      typeof value.username === "string"
      ? {
          id: value.id,
          objectId: value.objectId,
          username: value.username,
          email: typeof value.email === "string" ? value.email : null,
          method: value.method === "google" ? "google" : "email",
        }
      : null
  } catch {
    return null
  }
}

// Kept in memory too: a session must survive storage that refuses the write, and the snapshot has to
// stay the same object between renders.
let account = parseAccount(safeStorage.get(SESSION_KEY))
const listeners = new Set<() => void>()

// Whose data this tab may still hold in memory. Kept across a sign-out in another tab, which leaves
// this tab's caches filled.
let shownAccountId = account?.id

/** Records an account signed in with MSAL's tokens; a session's account is recorded here anyway. */
export function noteShownAccount(id: string) {
  shownAccountId = id
}

function setAccount(next: SignedInAccount | null) {
  account = next
  if (next) shownAccountId = next.id
  listeners.forEach((listener) => listener())
}

export function readSessionAccount(): SignedInAccount | null {
  return account
}

export function rememberSessionAccount(next: SignedInAccount) {
  safeStorage.set(SESSION_KEY, JSON.stringify(next))
  setAccount(next)
}

export function forgetSessionAccount() {
  safeStorage.remove(SESSION_KEY)
  setAccount(null)
}

// Another tab signed in or out. `key` is null when the whole storage was cleared.
function onStorage(event: StorageEvent) {
  if (event.key !== SESSION_KEY && event.key !== null) return
  const next = parseAccount(safeStorage.get(SESSION_KEY))
  if (next && shownAccountId && shownAccountId !== next.id) {
    // This tab's screens and caches belong to the previous account.
    reloadPage()
    return
  }
  setAccount(next)
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener("storage", onStorage)
  }
}

export function useSessionAccount(): SignedInAccount | null {
  return useSyncExternalStore(subscribe, readSessionAccount)
}
