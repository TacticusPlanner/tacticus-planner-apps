## 1. Account from shared/auth

- [ ] 1.1 Add `useIsAuthenticated` and `useSignedInAccount` to `@/shared/auth` and use them everywhere instead of MSAL's hooks and types.

## 2. Sessions

- [ ] 2.1 Remember the session's account, keep tabs in step, and open signed in from it.
- [ ] 2.2 Start sign-ins through the API while `SignInSessions` is on, and read the outcome on return.
- [ ] 2.3 Send API and player-data requests with the cookie and header; turn a 401 into a re-authentication.
- [ ] 2.4 Sign out of the session.
- [ ] 2.5 Record `auth_step` for sign-ins through the API.

## 3. Checks

- [ ] 3.1 Pin the API contract; unit tests for each requirement.
- [ ] 3.2 Run the flow on the local stack: sign in, reload, ended session, cancel, sign out.
- [ ] 3.3 Typecheck, lint and the affected tests.
