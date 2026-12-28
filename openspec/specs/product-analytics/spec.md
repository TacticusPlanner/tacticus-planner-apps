# product-analytics Specification

## Purpose

Defines when the web client may report product usage to the external analytics destination, whose identity it reports, and the privacy floor it holds to — capturing only signed-in users, only events the product has deliberately declared, and never the contents of what a user types into the planner.

## Requirements

### Requirement: Only signed-in, identified users are captured

The client SHALL NOT report any event — including page views — for a visitor who is not signed in and fully identified. Capture SHALL begin only once the user is authenticated **and** their analytics id is available, and SHALL cover no activity that happened before that point.

#### Scenario: A signed-out visitor browses the app

- **WHEN** a visitor who is not signed in navigates anywhere in the app, including anonymously-accessible pages
- **THEN** no event is reported and no analytics identity is established for them

#### Scenario: Authentication has completed but the account has not yet resolved

- **WHEN** a user is authenticated but their analytics id has not yet been retrieved
- **THEN** no event is reported until the analytics id is available

#### Scenario: The account cannot be retrieved

- **WHEN** a user is authenticated but their account record fails to load
- **THEN** no event is reported, and the failure does not surface an analytics-related error to the user

#### Scenario: Pre-sign-in activity is not backfilled

- **WHEN** a visitor browses several pages and then signs in
- **THEN** only activity from the point of identification onward is reported, and the earlier page views are not sent retroactively

The one exception is the sign-in steps of "Sign-in steps are reported once identified": they describe how the user got signed in, not what they did in the planner, and are sent only once that user is identified.

### Requirement: The reported identity is the pseudonymous analytics id

When the client identifies a user to the analytics destination, it SHALL use the analytics id supplied by the API for that account. It SHALL NOT use the account's application user id, display name, email address, or any other account attribute as the reported identity, and SHALL NOT attach them as properties.

#### Scenario: Identification uses the analytics id

- **WHEN** a signed-in user is identified to the analytics destination
- **THEN** the reported identity is that account's analytics id

#### Scenario: Account attributes are never reported

- **WHEN** a signed-in user is identified to the analytics destination
- **THEN** no application user id, display name, or email address is sent as the identity or as a property

### Requirement: Signing out ends capture and clears the identity

When a user signs out, the client SHALL clear the established analytics identity and SHALL stop reporting events. Activity after sign-out SHALL NOT be attributed to the account that was signed in, nor reported anonymously.

#### Scenario: A user signs out

- **WHEN** a signed-in user signs out
- **THEN** the analytics identity is cleared and no further events are reported

#### Scenario: Browsing continues after sign-out

- **WHEN** a user signs out and then navigates to other pages
- **THEN** no event is reported for that navigation, and nothing is attributed to the previously signed-in account

#### Scenario: A different user signs in afterwards

- **WHEN** one user signs out and a different user signs in on the same device
- **THEN** the second user's events are attributed to their own analytics id and never to the first user's

### Requirement: Navigation is reported as declared page-view events

While a user is identified, the client SHALL report a page view (PostHog's `$pageview` event, so the built-in Web analytics dashboard works) when the active route changes. The event SHALL carry the route group and the view mode in use, so V2 navigation can be compared against the equivalent V1 measurements. The event SHALL NOT carry route parameters, query strings, or fragments that may contain user-specific values.

#### Scenario: Navigating between sections

- **WHEN** an identified user navigates from one route to another
- **THEN** a single `$pageview` event is reported for the destination route, carrying its route group and the current view mode

#### Scenario: A route that only redirects is not reported

- **WHEN** an identified user opens a route whose only job is to send them on to another page (a section's bare path such as `/plan` or `/dailies`, or an old address that moved)
- **THEN** a single `$pageview` event is reported for the page they land on and none for the route they were sent on from, and the redirect leaves no browser history entry of its own

#### Scenario: View mode reflects the layout in use

- **WHEN** an identified user is served the mobile layout rather than the desktop layout
- **THEN** the reported view mode distinguishes the two

#### Scenario: Route detail is not reported

- **WHEN** an identified user navigates to a route containing parameters or a query string
- **THEN** the reported event identifies the route and its group, and does not include the parameter or query values

#### Scenario: URLs the SDK adds on its own are redacted too

- **WHEN** an identified user leaves or reaches a route containing parameters, or a web vitals metric is reported for it
- **THEN** the previous-page path is reported as that page's route pattern, and every URL in the event, including those nested inside web vitals metrics, carries the route pattern or no query string, never the parameter or query values

### Requirement: Only declared events are captured

The client SHALL report only events the product has explicitly declared. It SHALL NOT enable automatic capture of clicks, taps, form interactions, keystrokes, or input values, and SHALL NOT record or replay user sessions. A declared event MAY be derived from taps (such as `rage_tap`) as long as it carries no input value or page text. Every reported event SHALL carry the app version of the build that sent it (`app_version`), including after the user signs out and back in, so any event can be attributed to a release. Exception events SHALL also carry it as `build_version`, because Error Tracking sets `app_version` from the release it resolves from the stack's script files, and a script file left unchanged across builds resolves to the first build that shipped it.

#### Scenario: Events name the build that sent them

- **WHEN** an identified user's page view, web vitals or exception event is sent from a versioned build
- **THEN** the event carries that build's app version

#### Scenario: Exceptions keep the build that sent them

- **WHEN** an exception is thrown from a script file that is unchanged since an earlier build
- **THEN** the exception's `build_version` names the build that sent it, whatever release Error Tracking resolves

#### Scenario: Interacting with the planner

- **WHEN** an identified user clicks buttons, edits fields, and types into planner inputs at a normal pace
- **THEN** no event is reported for those interactions and no input value is transmitted

#### Scenario: No session recording

- **WHEN** an identified user uses the app
- **THEN** no session recording or replay of their activity is captured

### Requirement: Analytics is inert when not configured and never degrades the app

When no analytics destination is configured, the client SHALL run normally and attempt no outbound analytics request. A slow, blocked, or failing analytics destination SHALL NOT delay rendering, block navigation, or surface an error to the user.

#### Scenario: Running without analytics configuration

- **WHEN** the app runs with no analytics destination configured
- **THEN** it behaves normally and no outbound analytics request is attempted

#### Scenario: The analytics destination is blocked

- **WHEN** a browser extension or network policy blocks requests to the analytics destination
- **THEN** the app continues to render and navigate normally and shows the user no error

### Requirement: Each environment reports to its own analytics project

When a staging-specific analytics token is configured, the staging deployment SHALL report to an analytics project distinct from production's, so staging page views, declared events and client errors never mix into production measurements. Without one, staging SHALL send nothing and SHALL NOT fall back to the production token.

#### Scenario: Page view on staging

- **WHEN** an identified user navigates on the staging deployment
- **THEN** the `$pageview` event is recorded in the staging analytics project and not in production's

#### Scenario: Staging without its own configuration

- **WHEN** the staging build is produced without a staging-specific analytics token
- **THEN** analytics is inert on staging (no outbound request), rather than falling back to the production token

### Requirement: Client errors are a declared event

A client error (see `client-error-reporting`) SHALL be the only exception event (`$exception`) the client reports, so it appears in error tracking. It SHALL follow every privacy rule of this capability: identified users only, pseudonymous identity, no input values, no route parameters or query strings. The SDK's own exception autocapture SHALL stay off. A failed API call that a page shows is reported as `api_error_shown`, not as an exception.

#### Scenario: Error while editing a goal

- **WHEN** an identified user has typed into a goal form and an uncaught error occurs
- **THEN** the reported exception carries the message, stack, route group and app version, and none of the typed values

### Requirement: Analytics code is loaded only once a user is identified

The client SHALL NOT download or initialise the analytics SDK until a signed-in user's analytics id is available. Before that point no analytics script is requested and no analytics network traffic of any kind occurs. Loading the SDK SHALL NOT delay rendering or navigation, and a failed or blocked SDK download SHALL leave the app fully functional with capture silently off.

#### Scenario: Signed-out visitor on an anonymous page

- **WHEN** a visitor who is not signed in opens any page, including anonymously-accessible Library pages
- **THEN** no analytics script is downloaded and no request to the analytics destination is made

#### Scenario: User becomes identified

- **WHEN** a signed-in user's analytics id becomes available
- **THEN** the analytics SDK is downloaded, the identity is established, and the page view for the current route is reported once the SDK is ready

#### Scenario: SDK download blocked

- **WHEN** the analytics script cannot be downloaded (network policy, blocker, outage)
- **THEN** the app renders and navigates normally, shows no error, and reports nothing

#### Scenario: Signing out before the SDK finished loading

- **WHEN** a user signs out while the analytics SDK is still downloading
- **THEN** no event is reported for that user and no identity is established when the download completes

### Requirement: Sign-in steps are reported once identified

The client SHALL record each step the sign-in machinery takes on the device (the cached-token restore, the hidden-frame check, a quiet renewal started, skipped or returned, an interactive redirect started or returned) and SHALL report them as `auth_step` events only once the user is identified, each dated when it happened and grouped by page load. A step carries its name, outcome, protocol error code (MSAL's code plus Entra's AADSTS code, never the error message), and, where they apply, whether it started from a cached account or a remembered hint, why a renewal was skipped, whether an interactive redirect was started by the app or the user, the sign-in method and whether a fresh login was asked for. It SHALL NOT carry a username, login hint, token, URL or error message. The device keeps at most 60 steps from the last 7 days, sends each once, and drops them on sign-out.

#### Scenario: A sign-in loop is reported after the user signs in by hand

- **WHEN** a returning user's restore fails, a quiet renewal comes back without a session and the app starts an interactive redirect, and the user then signs in
- **THEN** once they are identified, each of those steps is reported as `auth_step` with its outcome and error code, dated when it happened

#### Scenario: A redirect response never arrives

- **WHEN** a redirect left the page and the page it returns to finds no response
- **THEN** a `no_response` return step is recorded

#### Scenario: Nobody signs in afterwards

- **WHEN** the recorded steps end with the visitor signed out and nobody signs in on the device
- **THEN** nothing is reported, and steps older than 7 days are dropped

### Requirement: Installing the app is a declared event

The client SHALL report `app_install_guide_opened` (source `homeCard`, `accountMenu` or `search`, the install platform, and whether the browser offered its prompt) when the install guide opens, `app_install_prompt_answered` (source and `accepted` or `dismissed`) when the browser's install prompt is answered, and `app_install_card_dismissed` (the install platform) when the user dismisses the Home install banner before installing.

#### Scenario: Installing from Home

- **WHEN** an identified user taps Install on the Home banner and accepts the browser's prompt
- **THEN** `app_install_prompt_answered` is reported with source `homeCard` and outcome `accepted`

#### Scenario: Installing from search

- **WHEN** an identified user chooses Install app in navigation search
- **THEN** `app_install_guide_opened` is reported with source `search`, and a prompt answered from that guide is reported with source `search`

### Requirement: Web vitals are reported with diagnostic attribution

While a user is identified, the client SHALL report Core Web Vitals (CLS, INP, LCP, FCP) for the pages they use, each labelled with the route pattern of the page the metric was measured on. CLS, INP and LCP SHALL carry diagnostic attribution limited to element selectors, the interaction type, the LCP resource URL without its query string, and timing values. Attribution SHALL NOT include text content, input values or any URL parameter or query values.

#### Scenario: A metric is sent after the user has moved on

- **GIVEN** an identified user loads `/library/characters/abc-123` and navigates to `/home` before that page's LCP is sent
- **WHEN** the LCP metric is reported
- **THEN** it is reported against `/library/characters/:entityId`, not `/home`

#### Scenario: A layout shift or slow interaction is sent from a later page

- **GIVEN** an identified user's page shifts, or responds slowly to a tap, on `/legendary-events/:eventId/run`, and the user then moves to `/home`
- **WHEN** the CLS or INP value is sent from `/home` as the page is hidden
- **THEN** the metric is labelled with `/legendary-events/:eventId/run`, the route open at its largest shift or at its slowest interaction, in its own `web_vitals_<metric>_route` property
- **AND** the event's own path is that route only when every metric it carries was measured there

#### Scenario: A layout shift is attributed

- **WHEN** a CLS value is reported for an identified user
- **THEN** it carries the selector of the element with the largest shift, its time and its value, and no text from the page

#### Scenario: A slow interaction is attributed

- **WHEN** an INP value is reported for an identified user
- **THEN** it carries the selector of the interaction target, the interaction type and the input-delay, processing and presentation timings, and no input value

### Requirement: Navigation search usage is a declared event

The client SHALL report `navigation_search_opened` when navigation search opens, with how it was opened (`shortcut`, `topBar` or `mobileMenu`) and the view mode. It SHALL report `navigation_search_item_selected` for each row or phone Menu chip picked, with the item's kind (page, recent page, action, a unit's Create goal, Find in Collection, or an entity kind), its target (the page's nav path, the action id or the entity's game id), its group, its 1-based position in the list or chip row, the query's length, whether it was picked with the keyboard or the pointer, and the view mode. It SHALL report `navigation_search_dismissed` when search closes without a pick, with the query's length, the number of rows listed and the view mode. No navigation search event SHALL carry the text of the query, and Find in Collection SHALL report no target.

#### Scenario: Opening a unit from the keyboard

- **WHEN** an identified desktop user opens search from the top bar, types "calgar" and presses Enter on Marneus Calgar
- **THEN** `navigation_search_opened` is reported with source `topBar`, and `navigation_search_item_selected` with kind `characters`, target `ultraCalgar`, query length 6 and method `keyboard`, and neither event carries "calgar"

#### Scenario: Closing without a pick

- **WHEN** an identified user types a query with no results and closes search
- **THEN** `navigation_search_dismissed` is reported with the query's length and 0 rows, and no pick is reported

#### Scenario: Picking a chip on the phone

- **WHEN** an identified user opens the Menu and taps the Create goal chip
- **THEN** `navigation_search_item_selected` is reported with kind `action`, target `createGoal`, group `chips`, position 1 and method `pointer`

### Requirement: Phone navigation taps are a declared event

The client SHALL report `mobile_nav_tapped` when a user taps a phone bottom bar slot (a section, Sync or Sign up), the More button, the header's page picker, Feedback, What's new or the account avatar, with the tap's target (`home`, `plan`, `dailies`, `legendaryEvents`, `library`, `myGame`, `createGoal`, `sync`, `signUp`, `menu`, `pagePicker`, `feedback`, `whatsNew` or `account`) and which phone navigation drew it (`nav_version` `v1`, `v2` or `v3`; this release sends `v3`). It SHALL carry nothing else.

#### Scenario: Syncing from today's bar

- **WHEN** an identified user taps the Sync button above the phone bar
- **THEN** `mobile_nav_tapped` is reported with target `sync` and nav version `v3`

#### Scenario: Opening the page picker

- **WHEN** an identified user taps the header's page picker
- **THEN** `mobile_nav_tapped` is reported with target `pagePicker` and nav version `v3`

### Requirement: Tacticus Planner Link usage is a declared event

The client SHALL report `link_dialog_opened` when a user opens the Tacticus Planner Link dialog, with the platform (`windows`, or `mac` where the dialog offers the upload only). It SHALL report `link_status_checked` with what the dialog's Link check found (`ready`, `noGameFile` or `notRunning`) and Link's version when Link answered: for the first check after the dialog opens, and again only when a later check finds a different status. It SHALL report `link_sync_finished` whenever a sync ends, with its source (`link` or `upload`), its result (`done`, `notRunning`, `noGameFile`, `badFile` or `failed`), Link's version when the file came through Link, and how many sections the sync updated. These events SHALL carry nothing else: no file content, player name or account data.

#### Scenario: Starting Link while the dialog is open

- **WHEN** an identified user opens the Link dialog with Link not running, starts Link and clicks Check again
- **THEN** `link_status_checked` is reported with status `notRunning`, then with status `ready` and Link's version

#### Scenario: A sync through Link

- **WHEN** an identified user clicks Sync progress and the sync updates the Onslaught section only
- **THEN** `link_sync_finished` is reported with source `link`, result `done`, Link's version and 1 updated section

#### Scenario: Uploading a file that is not a game file

- **WHEN** an identified user picks a file that is not a game file in Upload file
- **THEN** `link_sync_finished` is reported with source `upload`, result `badFile`, no Link version and 0 updated sections

### Requirement: Local read failures are a declared event

The client SHALL report `local_read_failed` when local reads fail after their own retry, with the reads that failed (`catalog:<dataset>`, `player:<chunk>` or `composite:<name>`, never ids) and each read's error name. Failures within 2 seconds SHALL be sent as one event, each read at most once per page load, and at most 5 events per page load. It SHALL carry no player data.

#### Scenario: Several cards fail together

- **WHEN** the Legendary Events, characters and events-calendar reads fail within the same second
- **THEN** one `local_read_failed` is reported listing the three reads and their error names

#### Scenario: Retrying a broken read

- **WHEN** the user taps Retry on a read that was already reported and it fails again
- **THEN** no further `local_read_failed` is reported for it in this page load

### Requirement: A reset of local data is a declared event

The client SHALL report `local_data_reset` when the user confirms Reset local data, with the outcome (`deleted`, `blocked` or `stuck`) and how many local reads were failing, sent at once so it leaves before the reload.

#### Scenario: Resetting

- **WHEN** an identified user confirms Reset local data and both databases are deleted
- **THEN** `local_data_reset` is reported with outcome `deleted` before the page reloads

### Requirement: Phone Home taps and carousel scrolls are declared events

The client SHALL report `home_item_tapped` when a user taps an item on the phone Home, with its section (`search`, `quickLink`, `rightNow`, `event`, `guild`, `legendaryEvent` or `nextLegendaryEvent`), its target (the opened page's route pattern, or the item's kind such as a token's mode or an event's type; never ids, names or free text) and its zero-based position in its section. It SHALL report `home_carousel_scrolled` once per Home visit for each carousel (`quickLinks`, `events`) the user scrolls sideways. Neither SHALL carry anything else.

#### Scenario: Tapping a quick link

- **WHEN** an identified user taps the third quick link on the phone Home
- **THEN** `home_item_tapped` is reported with section `quickLink`, the link's route as target and position 2

#### Scenario: Scrolling the events carousel

- **WHEN** an identified user scrolls the Events carousel twice in one visit
- **THEN** `home_carousel_scrolled` is reported once, with carousel `events`

### Requirement: Roster share link actions are declared events

The client SHALL report `roster_share_link_created` (with whether it replaced a link), `roster_share_link_copied` (with `copy` or `share`) and `roster_share_link_turned_off` from the Share roster dialog. They SHALL carry neither the token nor the URL. The shared roster page SHALL report its page view with the route pattern `/shared/roster/:token`, never the token.

#### Scenario: Replacing a link

- **WHEN** an identified player confirms Create new link
- **THEN** `roster_share_link_created` is reported with `replaced: true` and no token

### Requirement: Rage taps are a declared event

The client SHALL report `rage_tap` once per burst when an identified user taps the same control 3 or more times within 1 second. The event SHALL name the control only by its nearest test id with record ids replaced, its kind (`data-slot`, role or tag) and whether it was disabled, plus the viewport band and the page's route pattern and group. It SHALL carry no page text. Taps in text entry, on sliders, on plain text and inside controls marked `data-rapid-taps` SHALL NOT count.

#### Scenario: Tapping a control that does nothing

- **WHEN** an identified user taps a disabled Sync button 4 times within a second
- **THEN** one `rage_tap` is reported naming the button's test id, `is_disabled` true and the page's route pattern, and none of the button's text

#### Scenario: Using a stepper

- **WHEN** an identified user taps a number stepper's + button 5 times quickly
- **THEN** no `rage_tap` is reported

### Requirement: Shown API errors are a declared event

The client SHALL report `api_error_shown` when an API call fails and leaves a query with no data to show, or a mutation in its error state. The event SHALL carry the API route template (never the URL), the HTTP status (0 when no response came back), the API's issue code when it sent one, the sorted paths of the fields a validation failure names (`invalid_fields`, empty when it names none; never their values or messages), the cause when no response came back (`network_cause`: `offline`, `timeout` or `network`, else null), the browser's message when the failure isn't the API client's (`error_message`: at most 80 characters with URLs, UUIDs and numbers of four or more digits replaced, else null), whether it was a query or a mutation, and the page's route pattern and group. A 401 SHALL NOT be reported, and the same kind, route and status SHALL be reported at most once a minute.

#### Scenario: A background refetch fails

- **WHEN** a query that already shows data refetches and the call fails
- **THEN** no `api_error_shown` is reported

#### Scenario: Saving fails

- **WHEN** an identified user saves a goal and the API answers 409 with an issue code
- **THEN** `api_error_shown` is reported with the route template, status 409, that issue code and `kind` `mutation`

#### Scenario: Validation fails

- **WHEN** an identified user saves goals and the API answers 400 with a message for `goals[0].config.rank.start`
- **THEN** `api_error_shown` is reported with issue code `validation` and `invalid_fields` holding only that field path, and none of the message or the value sent

#### Scenario: The connection drops while a page loads

- **WHEN** an identified user opens Goals and the goals request is rejected by fetch while the browser is offline
- **THEN** `api_error_shown` is reported with `api_route` `/goals`, status 0 and `network_cause` `offline`

#### Scenario: A failure that isn't the API client's

- **WHEN** a query with no data fails with a `TypeError` that didn't come from the API client
- **THEN** `api_error_shown` is reported with `api_route` `unknown`, status 0, a null `network_cause` and the error's message as `error_message`

#### Scenario: The message names a URL or an id

- **WHEN** such a `TypeError` reads `Failed to fetch dynamically imported module: https://tacticusplanner.app/assets/a.js`
- **THEN** `error_message` is `Failed to fetch dynamically imported module: {url}`

### Requirement: Library offers usage is a declared event

The client SHALL report `library_offer_details_opened` when a user opens an offer's details, with the prices shown (`list` or `forYou`), the kind of its event (`none` when no event sells it) and its verdict when it has one; `library_offers_filter_set` when a user sets a filter, with which one (`event`, `category`, `reward` or `unit`); and `library_offers_prices_changed` when a user switches Prices, with the new choice. None SHALL carry an offer's id, a filter's value or player data.

#### Scenario: Opening a battle pass

- **WHEN** an identified user opens a battle pass's details with For you prices and a Great verdict
- **THEN** `library_offer_details_opened` is reported with prices `forYou`, event kind `battlePass` and verdict `great`

#### Scenario: Clearing a filter

- **WHEN** the user sets a filter back to All
- **THEN** no `library_offers_filter_set` is reported

### Requirement: A Legendary Event run's result is a declared event

The client SHALL report `legendary_event_run_completed` once per run and browser, the first time the event page is open within five days after the run's scheduled end with its figures known, on any tab. Signing out clears what the browser remembers, so signing back in within those days reports the run again. A browser that can't store that it reported the run SHALL NOT report it.

The event SHALL carry the event id, the run, the points reached, the target points of the project planned for that run, the points the token plan forecast for the run's end when the page first showed one during the run, the tokens held at the last sync the page saw during the run, the whole hours the run still had at that sync, and the number of teams. Points SHALL be rounded to the nearest hundred. A figure the browser never saw SHALL be null.

- **Points** are the synced points of a sync from after the run's end; the report waits for one. When that sync failed, they are the run record's.
- **Target** is the active project's that targets the run, else the last one the page saw during the run (the project may target the next run by then). The report waits until the projects are read.
- **Forecast, tokens and hours** are taken only from a sync made during the run, and the forecast only once the account's planning settings are read.

#### Scenario: A planned run ends

- **GIVEN** a run whose plan first forecast 21,340 points, a project target of 21,000, and a last sync 5 hours before the end with 3 tokens held
- **WHEN** the player opens the event page the next day with 19,870 points synced
- **THEN** `legendary_event_run_completed` is reported with points 19900, target points 21000, forecast points 21300, 3 tokens left and 5 hours left at sync

#### Scenario: The last points came after the last sync of the run

- **GIVEN** a run last synced at 15,000 points, after which the player reached 19,870
- **WHEN** the player opens the event page the next day and the sync on opening finishes
- **THEN** the event is reported with points 19900

#### Scenario: The run's last progress was early

- **GIVEN** a player whose last clear was on the run's second day
- **WHEN** the player opens the event page the day after the run ended
- **THEN** the event is reported

#### Scenario: The project moved on to the next run

- **GIVEN** a project that targeted run 2 with 21,000 points and was replanned for run 3 during run 2
- **WHEN** run 2's event is reported
- **THEN** its target points are 21000

#### Scenario: Opening the page again

- **WHEN** the same player opens the event page again
- **THEN** the event is not reported a second time

#### Scenario: The run was played on another device

- **GIVEN** a browser that never opened the event page during the run
- **WHEN** the player opens it there after the run
- **THEN** the event is reported with null forecast points, tokens left and hours left at sync

### Requirement: A fixed-list route parameter is reported by value

Where a route declares that a parameter only takes values from a fixed list (a page's tabs), the reported route pattern SHALL carry that value instead of the parameter's placeholder, so each tab is a route of its own in page views, web vitals and every other event that names its page. A value outside the list, and every parameter not declared this way, SHALL stay a placeholder.

#### Scenario: Each tab of an event page is a route of its own

- **WHEN** an identified user opens `/legendary-events/shadowsun/run` and then switches to the Plan tab
- **THEN** one `$pageview` is reported for `/legendary-events/:eventId/run` and one for `/legendary-events/:eventId/plan`, and neither carries `shadowsun`

#### Scenario: An event page address with an unknown tab

- **WHEN** an identified user opens `/legendary-events/shadowsun/anything-else`
- **THEN** the `$pageview` is reported for `/legendary-events/:eventId/:tab`

### Requirement: A page's query tab is part of the reported route

Where a page keeps its tab in a query parameter, its route SHALL declare the parameter, its tabs and the default one, and the reported route pattern SHALL end with the open tab as an extra segment. The default tab, and a value that is no tab, SHALL report the route alone. No other query value SHALL be reported.

#### Scenario: A query tab is a route of its own

- **WHEN** an identified user opens `/library/raid-bosses/Hive` and then switches to its Meta tab (`?tab=meta&season=…`)
- **THEN** one `$pageview` is reported for `/library/raid-bosses/:entityId` and one for `/library/raid-bosses/:entityId/meta`, and neither carries the boss or the season

#### Scenario: A metric measured before a tab switch

- **GIVEN** an identified user loads `/library/shops?shop=war` and switches to the Guild tab before that page's LCP is sent
- **WHEN** the LCP metric is reported
- **THEN** it is reported against `/library/shops/war`
