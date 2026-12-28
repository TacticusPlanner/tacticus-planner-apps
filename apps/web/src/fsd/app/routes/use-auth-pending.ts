import { useMsal } from "@azure/msal-react"

import {
  useAuthInteractionInProgress,
  useIsAuthenticated,
  useSilentSignInStatus,
} from "@/shared/auth"

/**
 * Whether a signed-out first render may still turn into a signed-in one: MSAL is mid-interaction,
 * the silent restore is running (spec: silent-sign-in), or the instance already holds an account that
 * msal-react's state has not caught up with. Guards wait instead of sending the visitor to the
 * landing page, so a returning user goes from the boot screen straight to their page.
 */
export function useAuthPending() {
  const { instance } = useMsal()
  const interactionInProgress = useAuthInteractionInProgress()
  const isAuthenticated = useIsAuthenticated()
  const silentSignInStatus = useSilentSignInStatus()

  if (interactionInProgress) return true
  if (isAuthenticated) return false
  return (
    silentSignInStatus === "checking" || instance.getAllAccounts().length > 0
  )
}
