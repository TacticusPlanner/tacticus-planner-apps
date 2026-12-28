## Context

About 110 files import MSAL's hooks or types, and the API client attaches a bearer token from MSAL. Both ways of being signed in have to work side by side during the rollout.

## Decisions

### `shared/auth` owns the account

`useIsAuthenticated()` and `useSignedInAccount()` return the session's account when there is one, otherwise MSAL's. Components stop importing MSAL. The account keeps MSAL's id format (`<oid>.<tid>`), so the data stored on the device still belongs to the same account after the switch.

### The session's account is remembered on the device

`tp.auth.session` holds the account's id, username, email and sign-in method, the same facts MSAL keeps today and no secret. The app opens signed in from it without waiting for a request, also offline. The first API call that answers 401 says the session has ended; the account stays until the redirect it starts has returned, as MSAL's does. The `storage` event keeps other tabs in step.

### The API is asked when a sign-in starts

`auth/session` says whether sign-in is configured there. Asking at startup would delay every launch by a request; at sign-in the page is about to leave anyway. Without a yes, the browser flow is used, which keeps local stacks without the client secret working.

### The outcome comes back in the address

The API returns to the page with `signIn=<outcome>`. The app reads it before React mounts and before the router is created, removes it from the address, and on success asks `/api/v1/auth/session` who signed in.

### Analytics

The existing `auth_step` steps are kept. A sign-in through the API records the same started and returned steps with `via: "session"`, so the success measure (automatic redirects for returning players) reads from the same event.
