import { useRef } from "react"
import { useQuery } from "@tanstack/react-query"

import { useAnalyticsActions } from "@/shared/analytics"

import { checkLink } from "./link-client"
import type { LinkCheck } from "./link-client"

/** Link's status, checked when the dialog opens and again whenever the player comes back to the tab
 *  (after starting Link or the game). Off on a Mac, where Link doesn't run. Reports the first result,
 *  and each later one that differs, so analytics see "not running" turn into "ready". */
export function useLinkCheck(enabled = true) {
  const { captureEvent } = useAnalyticsActions()
  const lastReported = useRef<LinkCheck["status"] | null>(null)
  const reportChange = (check: LinkCheck) => {
    if (check.status === lastReported.current) return
    lastReported.current = check.status
    captureEvent({
      type: "link_status_checked",
      status: check.status,
      linkVersion: check.status === "notRunning" ? null : check.linkVersion,
    })
  }
  return useQuery({
    enabled,
    queryKey: ["tacticus-link", "status"],
    queryFn: async () => {
      const check = await checkLink()
      reportChange(check)
      return check
    },
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
  })
}
