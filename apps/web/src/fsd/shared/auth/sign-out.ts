import type { IPublicClientApplication } from "@azure/msal-browser"
import { clearAccountLocalData } from "./account-local-data"
import { forgetAuthJournal } from "./auth-journal"
import {
  forgetAccountHint,
  forgetFreshLogin,
  forgetAutoRedirects,
  forgetQuietRenewal,
} from "./authentication"
import { openPage } from "./redirect-lock"
import { forgetSessionAccount, readSessionAccount } from "./session"
import { endSession } from "./session-api"

async function forgetAccount() {
  await clearAccountLocalData()
  // A new tab must show the signed-out experience, not try to restore this account.
  forgetAccountHint()
  forgetFreshLogin()
  forgetQuietRenewal()
  forgetAutoRedirects()
  forgetAuthJournal()
}

export async function signOut(
  instance: IPublicClientApplication,
  accountId: string
): Promise<void> {
  if (readSessionAccount()) {
    // First, because only the API can end the session: when it can't be reached the player is still
    // signed in, and must see that rather than an app that looks signed out.
    const endSessionUrl = await endSession()
    await forgetAccount()
    forgetSessionAccount()
    openPage(endSessionUrl ?? "/")
    return
  }

  await forgetAccount()
  const account = instance
    .getAllAccounts()
    .find((candidate) => candidate.homeAccountId === accountId)

  await instance.logoutRedirect(account ? { account } : {})
}
