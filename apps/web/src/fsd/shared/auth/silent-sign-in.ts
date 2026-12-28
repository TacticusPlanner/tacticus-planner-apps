import { useSyncExternalStore } from "react"

import type { IPublicClientApplication } from "@azure/msal-browser"

import { attemptSilentSignIn, readAccountHint } from "./authentication"
import { readSessionAccount } from "./session"

export type SilentSignInStatus = "idle" | "checking" | "failed"

let status: SilentSignInStatus = "idle"
let hasStarted = false
const listeners = new Set<() => void>()

function setStatus(next: SilentSignInStatus) {
  if (status === next) {
    return
  }

  status = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot() {
  return status
}

// `hasStarted` is a module-level guard, not a component ref: it must hold across every consumer
// of useSilentSignInStatus (landing page, sidebar, mobile header, account menu), not just across
// re-renders of a single one, so the app attempts a silent restore at most once per page load
// regardless of how many callers exist or how many times AuthProvider's effect fires (e.g. under
// StrictMode's dev-mode double-invoke).
export function startSilentSignInOnce(instance: IPublicClientApplication) {
  if (hasStarted) {
    return
  }

  hasStarted = true

  // Signed in with a session: nothing to restore (spec: sign-in-sessions).
  if (readSessionAccount()) {
    return
  }

  // No tokens in this tab and no account hint on the device: nobody to restore.
  if (instance.getAllAccounts().length === 0 && !readAccountHint()) {
    return
  }

  setStatus("checking")

  void attemptSilentSignIn(instance).then((outcome) => {
    // A quiet renewal is leaving the page: keep the boot screen up until it does.
    if (outcome === "redirecting") return
    setStatus(outcome === "success" ? "idle" : "failed")
  })
}

export function useSilentSignInStatus() {
  return useSyncExternalStore(subscribe, getSnapshot)
}
