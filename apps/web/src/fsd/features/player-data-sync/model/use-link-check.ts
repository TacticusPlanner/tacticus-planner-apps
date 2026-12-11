import { useQuery } from "@tanstack/react-query"

import { checkLink } from "./link-client"

/** Link's status, checked when the dialog opens and again whenever the player comes back to the tab
 *  (after starting Link or the game). Off on a Mac, where Link doesn't run. */
export function useLinkCheck(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["tacticus-link", "status"],
    queryFn: () => checkLink(),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
  })
}
