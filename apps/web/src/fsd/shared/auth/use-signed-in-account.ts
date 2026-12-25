import { InteractionStatus } from "@azure/msal-browser"
import {
  useIsAuthenticated as useHasMsalAccount,
  useMsal,
} from "@azure/msal-react"

import { toSignedInAccount } from "./account-identity"
import type { SignedInAccount } from "./account-identity"
import { useLeavingPage } from "./leaving-page"
import { useSessionAccount } from "./session"

/** Whether someone is signed in: with the API's session, or with tokens kept by MSAL. */
export function useIsAuthenticated(): boolean {
  const hasMsalAccount = useHasMsalAccount()
  return useSessionAccount() !== null || hasMsalAccount
}

export function useSignedInAccount(): SignedInAccount | null {
  const session = useSessionAccount()
  const { accounts, instance } = useMsal()
  if (session) return session

  const account = instance.getActiveAccount() ?? accounts[0]
  return account ? toSignedInAccount(account) : null
}

/** Whether a sign-in or sign-out is under way, so nothing else should start one. */
export function useAuthInteractionInProgress(): boolean {
  const { inProgress } = useMsal()
  return useLeavingPage() || inProgress !== InteractionStatus.None
}
