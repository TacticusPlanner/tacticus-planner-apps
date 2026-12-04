## MODIFIED Requirements

### Requirement: The landing hero explains the product and offers sign-up and sign-in

The landing page SHALL open with a hero over datamined space art containing, in order: an eyebrow naming the planner as free and fan-made, a single `h1` headline, one sentence describing what the planner does, a primary "Get started, it's free" button that starts the same create-account redirect as the top bar's Sign up, a Sign in button that starts the same sign-in redirect as the top bar's Sign in, a secondary "Browse the library" link to `/library/characters`, and four short trust points: sign in with Google or email, syncs with a Tacticus API key, works on phone, open source. For a signed-in visitor the primary button SHALL instead be an "Open planner" link to `/home` and the Sign in button SHALL NOT be shown. While a sign-in interaction is in progress both buttons SHALL be disabled; while a silent sign-in check is running the Sign in button SHALL read the existing "Account detected — signing you in…" text and stay available. A failed sign-in or sign-up redirect SHALL show the existing localized authentication error toast. The `next` destination preserved by the route guard SHALL be honoured exactly as today (see `redirect-authentication`), and sign-in or sign-up started from a bare `/` SHALL return to `/home`.

#### Scenario: Visitor starts sign-up from the hero

- **WHEN** a signed-out visitor activates "Get started, it's free"
- **THEN** the create-account redirect starts and returns to `/home` once complete

#### Scenario: Returning player signs in from the hero

- **WHEN** a signed-out visitor activates the hero's Sign in
- **THEN** the sign-in redirect starts with the app's login request and returns to `/home` once complete

#### Scenario: Signed-in visitor

- **WHEN** a signed-in visitor views the landing page
- **THEN** the primary action is an "Open planner" link to `/home` and no Sign in button is shown

#### Scenario: Silent sign-in in progress

- **WHEN** the silent sign-in check is running as the landing page renders
- **THEN** the Sign in button reads "Account detected — signing you in…" and stays available

#### Scenario: Mobile hero keeps the call to action above the fold

- **WHEN** a signed-out visitor opens `/` at a 390 x 844 viewport
- **THEN** the headline, the primary button and the Sign in button are visible without scrolling and no content touches the top edge of the viewport

## ADDED Requirements

### Requirement: The landing page tells V1 players how to move over

For a signed-out visitor, the landing page SHALL show a "Coming from V1?" section directly below the hero, before the features. It SHALL say that V2 needs a new sign-in with Google or an email and no Microsoft account, that choosing "Import from V1" during setup brings over the API key, goals and teams, and that V1 stays as it is. A collapsed "What gets imported" disclosure SHALL list every part the V1 import offers, from the same list the import panel uses. A signed-in visitor SHALL NOT see the section.

#### Scenario: A signed-out V1 player reads how to move over

- **WHEN** a signed-out visitor opens the landing page and expands "What gets imported"
- **THEN** the section explains the new sign-in and lists every importable V1 part

#### Scenario: Signed-in visitors skip it

- **WHEN** a signed-in visitor opens the landing page
- **THEN** no "Coming from V1?" section shows
