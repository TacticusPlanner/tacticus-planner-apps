# privacy-policy Specification

## Purpose

Defines the public privacy page: where it lives, who can reach it, and what it must tell a visitor about the data Tacticus Planner handles, so the claims match what the app and API actually do.

## Requirements

### Requirement: A privacy page is public at /privacy

The app SHALL serve a privacy page titled "Privacy & cookies" (matching the Microsoft Entra ID sign-in branding link) at `/privacy` that renders for signed-out and signed-in visitors alike, without the onboarding gate, inside the public layout (see `landing-page`). It SHALL be linked from the public footer. Its route chunk SHALL load lazily so the landing page bundle does not grow by its text. Its browser title SHALL name the page.

#### Scenario: Signed-out visitor opens the privacy page

- **WHEN** a signed-out visitor follows the footer's Privacy & cookies link
- **THEN** `/privacy` renders the privacy notice without starting sign-in or redirecting to `/`

#### Scenario: Signed-in user without a configured API key

- **WHEN** a signed-in user who has not finished account setup opens `/privacy`
- **THEN** the privacy notice renders and the user is not sent to account setup

### Requirement: The privacy notice states what is collected and why

The page SHALL be localized in every supported locale and SHALL state, in plain language, with a "last updated" date:

- that Tacticus Planner is an unofficial, open-source fan project and who to contact (the Discord server and the GitHub organization);
- that sign-in is handled by Microsoft Entra External ID, and the planner keeps only the sign-in identifier it returns, a display name, and a last-seen time, not a password; that Google sign-in shares the user's name and email with Microsoft; that the account menu shows the email and sign-in method; and that the planner keeps those and the name from the sign-in, encrypted, in the sign-in session, which ends on sign-out or 90 days after the last visit;
- that a Tacticus API key the user provides is stored encrypted and used only to read the user's game and guild data from the Tacticus API;
- that the planner stores the user's synced game data, goals, projects, event plans, guild data and settings so the planner works across devices, and keeps a copy in the browser's local storage;
- that guild leaders confirmed in the planner can give the guild's players a name, including players without a planner account and former members, and that everyone in the guild sees those names; that those leaders see the synced Tacticus name of an account that claims a member and can reject the claim, which clears that account's Tacticus user id; that names and raid hits are kept, also after a player leaves the guild, until the guild's registration is deleted; that deleting a confirmed account also removes the name; and that anyone can ask the contact above to remove a name;
- that the guild's leaders choose how much of the guild's stored raid hits its Officers and Members can read: nothing, their own, their own with the guild's totals, or every member's hits; that by default Officers read every member's hits and Members their own with the guild's totals; that Leaders and Co-Leaders confirmed in the planner always read every member's hits; that an account waiting for confirmation reads only the guild's totals; and that a team used by fewer than three players is shown only to those who can read every member's hits;
- that each player can keep their raid tokens and bomb readiness from their guild in Guild Settings;
- that the planner sets no advertising cookies; that a first-party cookie keeps the user signed in for up to 90 days after the last visit; that the sign-in details, language and theme preferences and the local copy of planner data are kept in browser storage; that, for signed-in users only, PostHog analytics keeps its pseudonymous id in a first-party cookie and local storage; and that Microsoft's sign-in pages set their own cookies;
- that browsing without an account sends no analytics, and that for signed-in users, usage events and uncaught errors are sent to PostHog under a pseudonymous id, without autocapture, session replay, typed planner content, email or display name;
- that the feedback board (UserJot) identifies a signed-in user by a signed token for their planner account and display name only when they open it through the in-app feedback entry points, and that opening the public board link (as from the public footer) sends nothing from the planner;
- that the planner does not sell data or show ads;
- how to delete the account (Account settings, Account tab, "Purge my account"), choosing planner data only or planner data and the sign-in account (deleting the sign-in account is attempted; planner data is deleted even if that step fails), and that the browser's local copy is deleted when the user signs out.

#### Scenario: Notice covers analytics

- **WHEN** a visitor reads `/privacy`
- **THEN** it says signed-out browsing sends no analytics and names PostHog and the pseudonymous id for signed-in users

#### Scenario: Notice covers cookies

- **WHEN** a visitor reads `/privacy`
- **THEN** it has a cookies and browser storage section saying the planner sets no advertising cookies and naming PostHog's first-party analytics cookie for signed-in users

#### Scenario: Notice covers the sign-in session

- **WHEN** a visitor reads `/privacy`
- **THEN** it says what the sign-in session keeps, that a first-party cookie keeps the user signed in, and when the session ends

#### Scenario: Localized notice

- **WHEN** a visitor with the language set to Français opens `/privacy`
- **THEN** every heading and paragraph of the notice is in French

#### Scenario: Notice covers names of former members

- **WHEN** a visitor reads `/privacy`
- **THEN** it says guild leaders can name players who left or have no account, and how such a name is removed

#### Scenario: Notice covers raid access

- **WHEN** a visitor reads `/privacy`
- **THEN** it says guild leaders choose who reads whose raid hits, gives the defaults, and says how a player keeps their readiness private
