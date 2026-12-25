import type { IPublicClientApplication } from "@azure/msal-browser"
import { clearAccountLocalData } from "./account-local-data"
import { forgetAuthJournal } from "./auth-journal"
import {
  forgetAccountHint,
  forgetFreshLogin,
  forgetAutoRedirects,
  forgetQuietRenewal,
} from "./authentication"
import { setLeavingPage } from "./leaving-page"
import { openPage } from "./redirect-lock"
import { forgetSessionAccount, readSessionAccount } from "./session"
import { endSession } from "./session-api"

function forgetSignIn() {
  // A new tab must show the signed-out experience, not try to restore this account.
  forgetAccountHint()
  forgetFreshLogin()
  forgetQuietRenewal()
  forgetAutoRedirects()
  forgetAuthJournal()
}

export async function signOut(
  instance: IPublicClientApplication,
  accountId: string,
  /** `sessionEnded`: the API has already ended the session, so leave even if it can't be asked again. */
  { sessionEnded = false }: { sessionEnded?: boolean } = {}
): Promise<void> {
  if (readSessionAccount()) {
    // Keeps the current page from reacting to the account going away before the browser leaves.
    setLeavingPage(true)
    let endSessionUrl: string | null = null
    try {
      // First, because only the API can end the session: when it can't be reached the player is still
      // signed in, and must see that rather than an app that looks signed out.
      endSessionUrl = await endSession()
    } catch (error) {
      if (!sessionEnded) {
        setLeavingPage(false)
        throw error
      }
      console.warn("[auth] could not reach the provider's sign-out", error)
    }
    try {
      await clearAccountLocalData()
    } catch (error) {
      // The session is gone, so staying would only sign the player in again. The copy keeps its owner's
      // id, and the next account to sign in here empties it (claimAccountLocalData).
      console.error("[auth] could not delete the local data", error)
    }
    forgetSignIn()
    forgetSessionAccount()
    openPage(endSessionUrl ?? "/")
    return
  }

  await clearAccountLocalData()
  forgetSignIn()
  const account = instance
    .getAllAccounts()
    .find((candidate) => candidate.homeAccountId === accountId)

  await instance.logoutRedirect(account ? { account } : {})
}
