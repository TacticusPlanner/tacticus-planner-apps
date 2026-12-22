## Why

Players are sent through a sign-in redirect about once a day, because Entra ends a browser client's refresh token after 24 hours. They asked to stay signed in for weeks (REQ-265, REQ-345, tacticus-planner-api#227).

## What Changes

- With the `SignInSessions` flag on, every sign-in (a Sign in or Sign up button, an automatic re-authentication, or a quiet renewal) goes through the API's `/api/v1/auth/login`, which keeps the player signed in with a session cookie for 90 days from their last visit.
- Players move over at their next sign-in. Nobody is signed out early, and a player still on browser tokens keeps using them until then.
- Once moved, the app opens signed in at once, with no token restore, hidden frame or quiet renewal.
- Components read the signed-in account from `@/shared/auth` instead of from MSAL directly.

## Capabilities

### New Capabilities

- `sign-in-sessions`: signing in through the API, opening the app with a session, an ended session, and signing out of one.

### Modified Capabilities

- `privacy-policy`: the notice says what the session keeps, for how long, and that a cookie keeps the player signed in.
- `product-analytics`: `auth_step` says whether a redirect went through the API.

`redirect-authentication` and `silent-sign-in` still describe players on browser tokens; they shrink when MSAL is removed after the rollout.

## Impact

- `shared/auth`, `shared/api`, `packages/player-data` (request authorization), and the import of the sign-in hooks across the app.
- Companion change: `add-sign-in-sessions` in tacticus-planner-api, which deploys first.
- The privacy page's text changes; no other visible UI change.
