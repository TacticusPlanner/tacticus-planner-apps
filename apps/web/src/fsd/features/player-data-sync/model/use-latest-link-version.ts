import { useQuery } from "@tanstack/react-query"

import { fetchLatestLinkVersion } from "./link-version"

/** The newest released Link version, checked at most hourly while a running Link is found. */
export function useLatestLinkVersion(enabled: boolean) {
  return useQuery({
    queryKey: ["tacticus-link", "latest-release"],
    queryFn: () => fetchLatestLinkVersion(),
    enabled,
    retry: false,
    staleTime: 60 * 60 * 1000,
  })
}
