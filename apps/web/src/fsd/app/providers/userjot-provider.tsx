/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { useSearchParams } from "react-router"
import { useQueryClient } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"

import { watchCloseRequest } from "@workspace/ui/hooks/use-close-on-back"

import { accountQueries, useCurrentUser } from "@/entities/account"
import { safeStorage, storageKeys } from "@/shared/lib"
import { useTheme } from "@/shared/theme"
import type { Theme } from "@/shared/theme"

import { findWidgetBackButton } from "./userjot-back"
import {
  readUserJotDeepLink,
  userJotTokenContext,
  withoutUserJotDeepLink,
} from "./userjot-targets"
import type { UserJotOpenTarget } from "./userjot-targets"

type UserJotSdk = {
  open: (target?: UserJotOpenTarget) => void
  /** Closes the widget (v3 SDK; `toggle` uses it). Optional so a build without it leaves Back alone. */
  close?: () => void
  identify: (
    payload: { token: string } | null
  ) => Promise<{ identityTrust: "signed" | "unsigned" }>
  logout: () => void
  setTheme: (theme: "auto" | "light" | "dark") => void
  setLocale: (locale: string) => Promise<void>
  on: (event: string, handler: (payload?: unknown) => void) => () => void
  getState?: () => { widget?: { open?: boolean } } | undefined
}

declare global {
  interface Window {
    uj?: UserJotSdk
    /** Calls made before the SDK loaded; the SDK replays them once it runs. */
    $ujq?: unknown[][]
  }
}

// v3 is the only pin the vendor offers (accepted vendor risk).
const USERJOT_SDK_URL = "https://cdn.userjot.com/sdk/v3/uj.js"

// The vendor's queueing stub: every call made before the SDK loads is recorded and replayed by it.
// Installed at import (before any render), so the provider can call the SDK unconditionally.
if (!window.uj) {
  window.uj = new Proxy({} as UserJotSdk, {
    get: (_, method) =>
      method === "then"
        ? 0
        : (...args: unknown[]) => {
            ;(window.$ujq ||= []).push([method, ...args])
          },
  })
  ;(window.uj as unknown as { init: (...args: unknown[]) => void }).init(
    import.meta.env.VITE_USERJOT_PROJECT_ID,
    {
      // Feedback posted from the widget records the page path it came from (the default is the
      // origin only), so a report says which page it is about. Never the query string.
      pageContext: "path",
      widget: {
        launcher: false,
        // A team reply or vote on the user's own post pops up a short notice.
        whispers: true,
        // Never pop updates open: an unread newest update instead shows a dot that leads to the
        // Changelog (desktop feedback button, mobile avatar and Changelog row).
        notifications: { updates: "none" },
      },
    }
  )
}

type UserJotStatus = "idle" | "loading" | "ready" | "failed"

// Page-wide load state: one SDK script per page, shared by every consumer.
let sdkStatus: UserJotStatus = "idle"
const sdkListeners = new Set<() => void>()

function setSdkStatus(next: UserJotStatus) {
  sdkStatus = next
  sdkListeners.forEach((listener) => listener())
}

function subscribeSdkStatus(listener: () => void) {
  sdkListeners.add(listener)
  return () => {
    sdkListeners.delete(listener)
  }
}

/** Starts loading the SDK unless it is loading or loaded; a failed load is retried. */
function loadSdk() {
  if (sdkStatus === "loading" || sdkStatus === "ready") return
  setSdkStatus("loading")
  const script = document.createElement("script")
  script.type = "module"
  script.src = USERJOT_SDK_URL
  script.addEventListener("load", () => setSdkStatus("ready"))
  script.addEventListener("error", () => {
    script.remove()
    setSdkStatus("failed")
  })
  document.head.append(script)
}

/** Loads the SDK if needed and opens the widget once it has loaded. For the app error page, which
 *  replaces the shell (and with it the provider); everywhere else use `useUserJot().open`. */
export function openUserJotWidget(target?: UserJotOpenTarget) {
  loadSdk()
  window.uj?.open(target)
}

/** Opens Home, or the newest post while there is unread activity. The SDK starts loading now,
 *  so it is ready once the newest post is known; the feed reader is only needed on this click, so
 *  it stays out of the startup bundle (and out of components, which the React Compiler skips when
 *  they hold an `import()`). */
function openChangelogWidget(hasUnread: boolean) {
  if (!hasUnread) {
    openUserJotWidget({ to: "home" })
    return
  }
  loadSdk()
  void import("./userjot-latest-update")
    .then(({ resolveChangelogTarget }) =>
      resolveChangelogTarget(hasUnread, import.meta.env.VITE_USERJOT_PROJECT_ID)
    )
    .catch((): UserJotOpenTarget => ({ to: "updates" }))
    .then(openUserJotWidget)
}

/**
 * Subscribes to an SDK event for as long as the caller is mounted. Before the SDK loads, `on` is
 * the queueing stub: it returns no unsubscribe and the SDK attaches the handler later, so a cleanup
 * alone cannot detach it. The `active` flag turns such a leftover handler into a no-op instead.
 */
function onSdkEvent(event: string, handler: (payload?: unknown) => void) {
  let active = true
  const off = window.uj?.on(event, (payload) => {
    if (active) handler(payload)
  })
  return () => {
    active = false
    off?.()
  }
}

// Tokens live one hour. Re-identify on open only once the last identity is near that age: every
// identify() makes the SDK clear its viewer caches and abort in-flight loads, so doing it on each
// open broke the page the widget was loading (the "We couldn't load this page." error on first open).
const REIDENTIFY_AFTER_MS = 50 * 60 * 1000

// The widget is the SDK's own overlay, outside React, so the Dialog/Sheet/Drawer Back handling
// does not cover it: while it is open, Android Back steps back through its screens and then closes
// it, instead of leaving the page (or closing the installed app). Watched only when the loaded SDK
// has a `close` to call, as a guard against the unpinned v3 build dropping it; `open` fires from
// the real SDK, so the queueing stub (which answers any method name) is gone by then.
let releaseBackWatcher: (() => void) | undefined

function stopWatchingBack() {
  releaseBackWatcher?.()
  releaseBackWatcher = undefined
}

// Each Back press steps the widget back one screen while its screen has a Back button, and closes
// it from a screen without one. A watcher fires once, so a press that only stepped back sets up
// the next one.
function watchBackWhileOpen() {
  stopWatchingBack()
  if (typeof window.uj?.close !== "function") return
  releaseBackWatcher = watchCloseRequest(() => {
    releaseBackWatcher = undefined
    const back = findWidgetBackButton()
    if (back) {
      back.click()
      watchBackWhileOpen()
    } else {
      window.uj?.close?.()
    }
  })
}

const themeToUserJot: Record<Theme, "auto" | "light" | "dark"> = {
  system: "auto",
  light: "light",
  dark: "dark",
}

type UserJotContextValue = {
  /** Loads the SDK if needed; the widget opens once it has loaded. */
  open: (target?: UserJotOpenTarget) => void
  /** Opens the newest post directly while there is unread activity, otherwise Home. */
  openChangelog: () => void
  unreadCount: number
  /** `failed` when the SDK could not load: entry points disable with an explanation. */
  status: UserJotStatus
}

const UserJotContext = createContext<UserJotContextValue | undefined>(undefined)

export function UserJotProvider({ children }: { children: ReactNode }) {
  const isAuthenticated = useIsAuthenticated()
  const { state } = useCurrentUser()
  const { theme } = useTheme()
  const { i18n } = useTranslation()
  const { language } = i18n
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const [unreadCount, setUnreadCount] = useState(0)
  const status = useSyncExternalStore(subscribeSdkStatus, () => sdkStatus)
  // Bumped at the start of every identify() call and rechecked after each await, so a slow call
  // superseded by a newer one (sign-out or a different user, mid-fetch) becomes a no-op instead of
  // applying a stale identity after the newer call already ran.
  const identifyGenerationRef = useRef(0)
  // When the current signed identity was applied, or null when there is none.
  const identifiedAtRef = useRef<number | null>(null)

  const applicationUserId =
    state.status === "success" ? state.user.applicationUserId : null
  // Not read by identify(): a confirmed-name change only needs to trigger a fresh signed token.
  const confirmedDisplayName =
    state.status === "success" ? state.user.displayName : null

  // Signed identity only — never falls back to an unsigned `identify()`, per the "verified
  // identity" requirement. A failed fetch just leaves the widget anonymous rather than blocking it.
  const identify = useCallback(async () => {
    const sdk = window.uj
    if (!sdk) {
      return
    }

    const generation = ++identifyGenerationRef.current

    if (!isAuthenticated || !applicationUserId) {
      identifiedAtRef.current = null
      sdk.logout()
      return
    }

    // Until this call succeeds there is no fresh identity, so a failure is retried on the next open.
    identifiedAtRef.current = null
    try {
      // Read at call time, not a dependency: a language switch alone must not re-identify (each
      // identify() aborts what the widget is loading); the next token carries the new language.
      const { token } = await queryClient.query(
        accountQueries.userJotToken(userJotTokenContext(i18n.language))
      )
      if (identifyGenerationRef.current !== generation) {
        return
      }
      await sdk.identify({ token })
      if (identifyGenerationRef.current === generation) {
        identifiedAtRef.current = Date.now()
      }
    } catch (error) {
      console.error("Failed to identify the UserJot widget.", error)
      // Never leave a previous identity (e.g. another user's) applied when this one failed.
      if (identifyGenerationRef.current === generation) {
        sdk.logout()
      }
    }
  }, [isAuthenticated, applicationUserId, queryClient, i18n])

  useEffect(() => {
    void identify()
    // confirmedDisplayName: re-identify with a newly signed token after a name edit.
  }, [identify, confirmedDisplayName])

  // Read through a ref so the one `open` subscription always runs the current identify(); a
  // subscription per identify() would leave earlier ones (e.g. a signed-out logout()) attached.
  const identifyRef = useRef(identify)
  useEffect(() => {
    identifyRef.current = identify
  }, [identify])

  useEffect(() => {
    // A widget left open while the shell was unmounted (a trip to a public page) emits no new
    // `open`, so pick it up here. Only the loaded SDK is asked: the stub would queue the call.
    if (sdkStatus === "ready" && window.uj?.getState?.()?.widget?.open) {
      watchBackWhileOpen()
    }
    const off = onSdkEvent("open", () => {
      watchBackWhileOpen()
      const identifiedAt = identifiedAtRef.current
      if (
        identifiedAt !== null &&
        Date.now() - identifiedAt < REIDENTIFY_AFTER_MS
      ) {
        return
      }
      void identifyRef.current()
    })
    return () => {
      off()
      stopWatchingBack()
    }
  }, [])

  useEffect(() => {
    window.uj?.setTheme(themeToUserJot[theme])
  }, [theme])

  useEffect(() => {
    void window.uj?.setLocale(language)
  }, [language])

  useEffect(() => {
    return onSdkEvent("unread", (payload) => {
      const count = (payload as { count?: number } | undefined)?.count
      setUnreadCount(typeof count === "number" ? count : 0)
    })
  }, [])

  // Re-read the count when the widget closes: the dot must not outlive what the user just read,
  // even if the SDK settled the count without emitting a fresh `unread` event.
  useEffect(() => {
    return onSdkEvent("close", (state) => {
      stopWatchingBack()
      const count = (state as { unreadCount?: number | null } | undefined)
        ?.unreadCount
      if (typeof count === "number") setUnreadCount(count)
    })
  }, [])

  // Signed-in users load it in the background after first paint (effects run after paint);
  // anonymous visitors only when they first open it.
  useEffect(() => {
    if (isAuthenticated) loadSdk()
  }, [isAuthenticated])

  // A deep link (`?changelog=` / `?feedback=`) opens that post in the widget once, then leaves the
  // URL so a reload or Back does not reopen it. A changelog post opened this way counts as opened,
  // so the Changelog entry point and the Home card do not offer it again.
  useEffect(() => {
    const target = readUserJotDeepLink(searchParams)
    if (!target) return
    if ("updateId" in target) {
      safeStorage.set(storageKeys.userjotLastOpenedUpdate, target.updateId)
    }
    openUserJotWidget(target)
    setSearchParams(withoutUserJotDeepLink(searchParams), { replace: true })
  }, [searchParams, setSearchParams])

  const openChangelog = useCallback(
    () => openChangelogWidget(unreadCount > 0),
    [unreadCount]
  )

  const value = useMemo<UserJotContextValue>(
    () => ({
      open: openUserJotWidget,
      openChangelog,
      unreadCount,
      status,
    }),
    [openChangelog, unreadCount, status]
  )

  return (
    <UserJotContext.Provider value={value}>{children}</UserJotContext.Provider>
  )
}

export function useUserJot() {
  const context = useContext(UserJotContext)

  if (!context) {
    throw new Error("useUserJot must be used within UserJotProvider.")
  }

  return context
}
