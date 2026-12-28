import type { AccountInfo } from "@azure/msal-browser"

export type SignInMethod = "google" | "email"

/** The signed-in account, however the app is signed in (spec: sign-in-sessions). */
export type SignedInAccount = {
  /** `<object id>.<tenant id>`, MSAL's home account id: the key the browser's local copy is claimed under. */
  id: string
  objectId: string
  /** What the identity provider calls the account: a generated address for a Google user. */
  username: string
  /** The address to show, or null when none is known. */
  email: string | null
  method: SignInMethod
}

// Entra names a federated user `<object id>@<tenant domain>`; a local account's username is the
// address they typed.
const GENERATED_USERNAME = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}@/i

/** Whether the username is one Entra generated for a federated (Google) user. */
export function isGeneratedUsername(username: string): boolean {
  return GENERATED_USERNAME.test(username)
}

/**
 * Entra adds `idp` to the ID token only when an outside provider signed the user in; local email
 * accounts carry none. The claims alone are not enough: a cached account can come back without an
 * ID token, or with one that has no `idp` (production auth_step data, Nov 2026: Google accounts
 * read as email on one load and as Google on the next), so the generated username settles it.
 */
export function getSignInMethod(account: AccountInfo): SignInMethod {
  return account.idTokenClaims?.idp === "google.com" ||
    isGeneratedUsername(account.username)
    ? "google"
    : "email"
}

/**
 * The account's Entra object id (the `oid` claim): the id that finds the user in the Entra admin
 * center. MSAL keeps it as `localAccountId` even when a cached account comes back without an ID token.
 */
function getAccountObjectId(account: AccountInfo): string {
  const oid = account.idTokenClaims?.oid
  return typeof oid === "string" && oid !== "" ? oid : account.localAccountId
}

/**
 * The Tacticus Planner account id shown to the user: the Entra object id with a `tp-` prefix, so it can't
 * be mixed up with the in-game Tacticus user id (also a bare GUID) when both are pasted into a form. Strip
 * the prefix to find the user in Entra.
 */
export function getPlannerAccountId(account: SignedInAccount): string {
  return `tp-${account.objectId}`
}

/**
 * The address to show for the account, or null when the token has none. A Google user's `username`
 * (`preferred_username`) is a generated `<oid>@<tenant>.onmicrosoft.com`, so it only stands in for local accounts;
 * the `email` optional claim wins whenever the app registration emits it.
 */
function getAccountEmail(account: AccountInfo): string | null {
  const email = account.idTokenClaims?.email
  if (typeof email === "string" && email !== "") return email
  return getSignInMethod(account) === "email" ? account.username : null
}

/** An account signed in with tokens kept by MSAL. */
export function toSignedInAccount(account: AccountInfo): SignedInAccount {
  return {
    id: account.homeAccountId,
    objectId: getAccountObjectId(account),
    username: account.username,
    email: getAccountEmail(account),
    method: getSignInMethod(account),
  }
}
