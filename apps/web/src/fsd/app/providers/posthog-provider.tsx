import { useEffect, useEffectEvent } from "react"
import type { ReactNode } from "react"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { useLocation, useMatches } from "react-router"
import type { Params } from "react-router"

import { useIsAuthenticated } from "@azure/msal-react"

import { useCurrentUser } from "@/entities/account"
import { setApiErrorReporter } from "@/shared/api"
import type { ShownApiError } from "@/shared/api"
import {
  AnalyticsProvider,
  isFixedParamValue,
  reportedQueryTab,
  reportsPageView,
  useAnalyticsActions,
  watchRageTaps,
} from "@/shared/analytics"
import type { RageTap } from "@/shared/analytics"
import { takeAuthJournal } from "@/shared/auth"
import { setErrorReporter } from "@/shared/lib"
import { setLocalDataReporter } from "@/shared/local-data"

import { mapJournaledAuthStepToEvent } from "./auth-step-event"

// The matched route's concrete pathname with each param's value swapped back for its param name
// (e.g. "/library/characters/abc-123" + { entityId: "abc-123" } -> "/library/characters/:entityId")
// - so page_view reports which screen was used without reporting what was looked at. See design.md's
// "Page views report the matched route pattern". A param the route's `handle` declares as a fixed list
// (a page's tabs) keeps its value, so each tab is a route of its own: "/legendary-events/:eventId/run".
//
// A param's value is replaced as a literal substring, not a single `/`-split segment: react-router's
// catch-all route (routes.tsx's `{ path: "*" }`) reports its unmatched remainder under params["*"] as
// one value that can itself contain "/" (e.g. "foo/bar/baz" for a three-segment miss), so segment-only
// matching would leave a multi-segment splat - and any id-like value inside it - unredacted. Longest
// values are replaced first so a shorter param's value can't partially match inside a longer one.
//
// A page that keeps its tab in the query (`tabQueryHandle`) gets that tab as a last segment.
function toRoutePattern(
  {
    pathname,
    params,
    handle,
  }: { pathname: string; params: Params; handle?: unknown },
  search: string
): string {
  const definedParams = Object.entries(params).filter(
    (entry): entry is [string, string] =>
      entry[1] !== undefined && !isFixedParamValue(handle, entry[0], entry[1])
  )
  definedParams.sort(([, a], [, b]) => b.length - a.length)

  const pattern = definedParams.reduce((current, [name, value]) => {
    const placeholder = name === "*" ? "*" : `:${name}`
    return current.split(value).join(placeholder)
  }, pathname)
  const queryTab = reportedQueryTab(handle, search)
  return queryTab === null ? pattern : `${pattern}/${queryTab}`
}

// Error text can carry request URLs; their query strings may hold ids or tokens, so they are cut.
// A stack frame's trailing `:line:column` is kept: Error Tracking needs it to apply the source map.
function withoutQueryStrings(text: string): string {
  return text.replaceAll(
    /(https?:\/\/[^\s?#)]+)[?#][^\s)]*?((?::\d+){1,2})?(?=[\s)]|$)/g,
    "$1$2"
  )
}

export function PostHogProvider({
  children,
  routeGroup,
}: {
  children: ReactNode
  routeGroup: string | undefined
}) {
  return (
    <AnalyticsProvider>
      <PostHogIdentity routeGroup={routeGroup}>{children}</PostHogIdentity>
    </AnalyticsProvider>
  )
}

function PostHogIdentity({
  children,
  routeGroup,
}: {
  children: ReactNode
  routeGroup: string | undefined
}) {
  const isAuthenticated = useIsAuthenticated()
  const { state } = useCurrentUser()
  const { isReady, identifyUser, clearIdentity, captureEvent } =
    useAnalyticsActions()
  const isMobile = useIsMobile()
  const matches = useMatches()
  const { search } = useLocation()

  // Missing/undefined analyticsId (an unresolved account, an account-load error, or an apps
  // deployed-before-api mismatch) is treated exactly like "not identified" - no crash, no capture.
  const analyticsId =
    state.status === "success" ? state.user.analyticsId : undefined
  const isIdentified = isAuthenticated && Boolean(analyticsId)

  useEffect(() => {
    if (isAuthenticated && analyticsId) {
      identifyUser(analyticsId)
    } else {
      clearIdentity()
    }
  }, [isAuthenticated, analyticsId, identifyUser, clearIdentity])

  // Errors are reported only while identified, tagged with the current nav section.
  useEffect(() => {
    if (!isIdentified) return
    setErrorReporter((error, context) => {
      const asError = error instanceof Error ? error : null
      captureEvent({
        type: "client_error",
        name: asError?.name ?? "Error",
        message: withoutQueryStrings(asError?.message ?? String(error)),
        stack: asError?.stack ? withoutQueryStrings(asError.stack) : null,
        context: context ?? null,
        routeGroup: routeGroup ?? "unknown",
      })
    })
    return () => setErrorReporter(null)
  }, [isIdentified, captureEvent, routeGroup])

  // Local read failures and resets (spec: local-data-read-state), likewise only while identified;
  // failures from before identification wait in the reporter's queue.
  useEffect(() => {
    if (!isIdentified || !isReady) return
    setLocalDataReporter({
      readFailed: ({ reads, errorNames }) =>
        captureEvent({
          type: "local_read_failed",
          reads,
          errorNames,
          routeGroup: routeGroup ?? "unknown",
        }),
      reset: ({ outcome, failingReadCount }) =>
        captureEvent({
          type: "local_data_reset",
          outcome,
          failingReadCount,
          routeGroup: routeGroup ?? "unknown",
        }),
    })
    return () => setLocalDataReporter(null)
  }, [isIdentified, isReady, captureEvent, routeGroup])

  // Sign-in steps recorded on this device while nobody was identified (restores, quiet renewals,
  // redirects) are sent once the user is, dated when they happened (spec: product-analytics).
  useEffect(() => {
    if (!isIdentified || !isReady) return
    for (const entry of takeAuthJournal()) {
      captureEvent(mapJournaledAuthStepToEvent(entry))
    }
  }, [isIdentified, isReady, captureEvent])

  // A redirect-only route (e.g. a section's bare `/plan/`) has no pattern, so it reports nothing and
  // the page it sends the visitor on to is reported instead.
  const leafMatch = matches.at(-1)
  const routePattern =
    leafMatch && reportsPageView(leafMatch.handle)
      ? toRoutePattern(leafMatch, search)
      : undefined

  // Friction signals (spec: product-analytics), only while identified and loaded: rage taps on the
  // whole document and API failures a page can show. Each is tagged with the page it happened on,
  // read when it fires.
  const reportRageTap = useEffectEvent((tap: RageTap) => {
    captureEvent({
      type: "rage_tap",
      ...tap,
      routePattern: routePattern ?? null,
      routeGroup: routeGroup ?? "unknown",
    })
  })
  const reportApiError = useEffectEvent((error: ShownApiError) => {
    captureEvent({
      type: "api_error_shown",
      ...error,
      routePattern: routePattern ?? null,
      routeGroup: routeGroup ?? "unknown",
    })
  })
  useEffect(() => {
    if (!isIdentified || !isReady) return
    const stopRageTaps = watchRageTaps((tap) => reportRageTap(tap))
    setApiErrorReporter((error) => reportApiError(error))
    return () => {
      stopRageTaps()
      setApiErrorReporter(null)
    }
  }, [isIdentified, isReady])

  // Fires on an actual route-pattern change (specs/product-analytics/spec.md's "Navigation is
  // reported as declared page-view events") and once when the SDK becomes ready after
  // identification, reporting the route the user is on at that moment (the SDK is downloaded only
  // once a user is identified). isIdentified/routeGroup/isMobile/captureEvent are read when it fires
  // (an effect event) rather than being trigger dependencies, so signing in/out with the SDK already
  // loaded, a nav-section change, or a viewport resize on the *same* route never fires a spurious
  // extra page_view.
  const reportPageView = useEffectEvent((pattern: string) => {
    if (!isIdentified) return
    captureEvent({
      type: "page_view",
      routePattern: pattern,
      routeGroup: routeGroup ?? "unknown",
      viewMode: isMobile ? "mobile" : "desktop",
    })
  })
  useEffect(() => {
    if (routePattern && isReady) reportPageView(routePattern)
  }, [routePattern, isReady])

  return <>{children}</>
}
