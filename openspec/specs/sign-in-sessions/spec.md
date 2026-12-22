# sign-in-sessions Specification

## Purpose

With the `SignInSessions` flag on, the web app signs players in through the API and opens signed in from its session, without browser tokens.

## Requirements

### Requirement: Sign-in goes through the API while the flag is on

While the `SignInSessions` flag is on, every sign-in, sign-up, automatic re-authentication and quiet renewal SHALL go through the API's sign-in address, with the same prompt, account hint, return page, one-redirect-per-page, one-tab and loop-guard rules as the browser flow. While the flag is off, or cannot be read, the browser flow SHALL be used. A player signed in with browser tokens SHALL keep using them until their next sign-in.

#### Scenario: Player whose browser tokens expired

- **GIVEN** the flag is on and a Google player who last signed in two days ago
- **WHEN** they open the app
- **THEN** one automatic redirect returns them signed in on the same page, and later visits need no redirect

#### Scenario: Flag cannot be read

- **WHEN** the player presses Sign in and the flag request fails
- **THEN** the browser flow starts

### Requirement: The app opens signed in from the session

With a remembered session account, the app SHALL open signed in without a token restore, a hidden frame, a quiet renewal or a wait for the network. Requests SHALL carry the session cookie and the `X-Planner-Session` header and no bearer token.

#### Scenario: Returning after three weeks

- **GIVEN** a player who signed in through the API three weeks ago
- **WHEN** they open `/dailies/raids`
- **THEN** the page opens signed in, with no redirect

#### Scenario: Offline launch

- **WHEN** a player with a session opens the installed app offline
- **THEN** they see their saved data, not the signed-out page

### Requirement: The return from sign-in is read once

On return, the app SHALL read the outcome, remove it from the address before the first render, and on success load the account from the API. A cancelled sign-in SHALL show the signed-out app with no error. A quiet renewal that found no session SHALL show no error and start the renewal cooldown. Any other failure, including failing to load the account, SHALL show the sign-in error once, and the next sign-in SHALL ask for a fresh login.

An outcome in the address when no sign-in left this tab SHALL be removed without signing anyone out; the app MAY take up a session the API confirms.

#### Scenario: Successful return

- **WHEN** the browser returns to `/plan/goals?signIn=success`
- **THEN** the address reads `/plan/goals` and the player is signed in

#### Scenario: Cancelled

- **WHEN** the browser returns with `signIn=cancelled`
- **THEN** the player is signed out and sees no error

#### Scenario: Crafted link

- **WHEN** a signed-in player opens a posted link to `/home?signIn=failed`
- **THEN** Home opens and they stay signed in

#### Scenario: Back to a page a sign-in had left

- **WHEN** the Back button restores a page as it was when a sign-in left it
- **THEN** the page loads afresh, with the session the browser has now

### Requirement: An ended session signs the player in again

When a request made with the session answers 401, the app SHALL treat it as needing interaction, so the one automatic redirect starts. The remembered account SHALL stay until that redirect returns, so the player's data does not disappear while the page leaves; the return SHALL replace it, or forget it when it brings no session.

#### Scenario: Session ended on the server

- **WHEN** a player's session was ended and they open a signed-in page
- **THEN** the app starts one sign-in redirect and returns to that page

#### Scenario: Session ended while the app is open

- **WHEN** a player saves a goal after their session was ended
- **THEN** the app starts one sign-in redirect

#### Scenario: The redirect brings no session

- **WHEN** that redirect is cancelled or fails
- **THEN** the player lands signed out

### Requirement: Signing out ends the session

Signing out SHALL delete the account's local data and sign-in bookkeeping as before, end the session at the API, and leave for the identity provider's sign-out address. If the API cannot be reached the player SHALL stay signed in and see the sign-in error, because the cookie would still be valid. Once the session has ended the app SHALL leave even when the local data cannot be deleted; the next account to sign in on the device SHALL NOT see it.

#### Scenario: Sign out

- **WHEN** a player with a session signs out
- **THEN** they land on the signed-out app, and reopening it does not sign them in

#### Scenario: Sign out offline

- **WHEN** the sign-out request fails
- **THEN** the app shows an error, and the player's local data is still there

#### Scenario: Account deleted

- **WHEN** a player deletes their account and the sign-out request then fails
- **THEN** the app still forgets the sign-in and its local data and leaves, so no new account is created for them

#### Scenario: Another tab

- **WHEN** a player signs in or out in one tab
- **THEN** other open tabs show the same signed-in or signed-out state

#### Scenario: Moving to a session with other tabs open

- **GIVEN** a player signed in with browser tokens in two tabs
- **WHEN** one tab signs in through the API as the same player
- **THEN** the other tab stays on its page, with anything typed there

#### Scenario: Another tab changes accounts

- **WHEN** one tab signs out and signs in as someone else
- **THEN** other open tabs reload, so none of the first player's data stays on screen or in memory
