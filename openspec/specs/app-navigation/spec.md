# app-navigation Specification

## Purpose

Defines the behavior of the app-wide navigation shell — the desktop sidebar, the mobile bottom navigation and its menu drawer, navigation search, item descriptions, the shared page header (title, description, and a section's tab row), and how the desktop sidebar resolves a section entry to a starting child route — so that Level 2 destinations are discoverable in exactly one place (the shared header's tab row) instead of being duplicated with the sidebar, or duplicated against a page's own separately-rendered title and description. The mobile menu drawer keeps the full tree.

## Requirements

### Requirement: Mobile menu drawer lists top-level sections with their child pages nested beneath them

The phone Menu drawer, opened from the bottom bar's More button or Home's search field, SHALL list every top-level navigation section, with each section's child pages (if any) shown nested beneath it as direct links.

#### Scenario: Drawer keeps listing child pages

- **WHEN** the mobile menu drawer opens, for a section that has child pages
- **THEN** both the section's own entry and its child pages are shown as direct links in the drawer

#### Scenario: Mobile bottom bar keeps primary destinations unchanged

- **WHEN** the mobile bottom navigation bar renders
- **THEN** it shows Home, Plan, Dailies and LE, and More opens the drawer

### Requirement: Navigation search indexes every route and matches on label or description

Desktop navigation search and the mobile menu drawer's search field SHALL continue to index every route, including a section's child pages, so that child pages remain directly reachable by search even though they are not listed in the desktop sidebar. A trimmed, case-insensitive query SHALL match an item's label, its search keywords, its short description, or the labels of the section and group it sits in. Results SHALL be one flat list ranked by match quality, in this order: the label starts with the query; a word of the label starts with it; a keyword starts with it; a word of the description starts with it; a word of its section or group starts with it; every word of a multi-word query starts some word of the row; the query (three characters or more) appears anywhere in the label or description. Equal matches SHALL keep menu order. Each child page in the results SHALL show its group, else its section, as a muted breadcrumb. With an empty query the grouped route tree SHALL be shown in menu order.

#### Scenario: Searching for a child page's label finds it

- **WHEN** a user types a child page's label (e.g. "Machines of War") into desktop navigation search or the mobile drawer search field
- **THEN** that child page appears in the results and navigating to it goes directly to that child page's route

#### Scenario: Searching for text that only appears in an item's description finds it

- **WHEN** a user types a phrase that matches an item's description but not its label, into desktop navigation search or the mobile drawer search field
- **THEN** that item still appears in the results

#### Scenario: Title matches rank above description matches

- **WHEN** a user searches for "raid"
- **THEN** Raids, Guild Raids and Guild Raid Bosses are listed before pages that mention raids only in their description, such as Teams and Schedule

#### Scenario: Shorthand finds pages

- **WHEN** a user searches for "gw" or "lre"
- **THEN** Guild War Offense, respectively Legendary Events, is the first result

#### Scenario: A section name lists its pages

- **WHEN** a user searches for a section's name (e.g. "Dailies")
- **THEN** the section is the first result and its child pages follow

### Requirement: A desktop keyboard shortcut toggles navigation search

On desktop, pressing Ctrl+K (or Cmd+K on macOS) from anywhere in the app SHALL open the navigation search dialog if it is currently closed, and close it if it is currently open, regardless of which element has focus at the time. The desktop global top bar's Search button SHALL display the platform-appropriate shortcut hint, hiding the hint, but not the button's accessible name, when desktop width is constrained. The Search button SHALL NOT show a hover tooltip. This requirement is desktop-only; there is no mobile equivalent.

#### Scenario: Shortcut opens the dialog

- **WHEN** the navigation search dialog is closed and the user presses Ctrl+K (Cmd+K on macOS)
- **THEN** the dialog opens with its search input focused

#### Scenario: Shortcut closes an already-open dialog

- **WHEN** the navigation search dialog is already open and the user presses Ctrl+K (Cmd+K on macOS) again
- **THEN** the dialog closes

#### Scenario: Search button shows the shortcut hint

- **WHEN** a user views the desktop global top bar
- **THEN** the Search button displays the platform-appropriate shortcut hint ("⌘K" on macOS, "Ctrl+K" elsewhere)

### Requirement: A desktop keyboard shortcut triggers Create Goal

On desktop, for a signed-in user, pressing Ctrl+G (or Cmd+G on macOS) from anywhere in the app SHALL trigger the same Create Goal action as clicking the sidebar's Create Goal button, regardless of which element has focus at the time. The desktop sidebar's Create Goal button SHALL display the platform-appropriate shortcut hint. This requirement is desktop-only; there is no mobile equivalent.

#### Scenario: Shortcut opens the Create Goal sheet

- **WHEN** a user presses Ctrl+G (Cmd+G on macOS)
- **THEN** the Create Goal sheet opens, the same as clicking the sidebar's Create Goal button

#### Scenario: Create Goal button shows the shortcut hint

- **WHEN** a user views the desktop sidebar
- **THEN** the Create Goal button displays the platform-appropriate shortcut hint ("⌘G" on macOS, "Ctrl+G" elsewhere)

### Requirement: A desktop keyboard shortcut triggers Sync with Tacticus

On desktop, for a signed-in user, pressing Ctrl+Shift+S (or Cmd+Shift+S on macOS) from anywhere in the app SHALL trigger the same Sync with Tacticus action as clicking the sidebar's Sync button, regardless of which element has focus at the time, subject to the same disabled-while-syncing guard the button itself already has. The desktop sidebar's Sync button SHALL display the platform-appropriate shortcut hint. This requirement is desktop-only; there is no mobile equivalent.

#### Scenario: Shortcut starts a sync

- **WHEN** a sync is not already in progress and a user presses Ctrl+Shift+S (Cmd+Shift+S on macOS)
- **THEN** a sync starts, the same as clicking the sidebar's Sync button

#### Scenario: Shortcut is a no-op while a sync is already in progress

- **WHEN** a sync is already in progress and a user presses Ctrl+Shift+S (Cmd+Shift+S on macOS)
- **THEN** no second sync is triggered, matching the button's own disabled-while-syncing behavior

#### Scenario: Sync button shows the shortcut hint

- **WHEN** a user views the desktop sidebar
- **THEN** the Sync button displays the platform-appropriate shortcut hint ("⌘⇧S" on macOS, "Ctrl+Shift+S" elsewhere)

### Requirement: Menu drawer and navigation search show each item's description

The mobile menu drawer and the desktop navigation search dialog SHALL show each row on one line and SHALL show the short description of the highlighted row after its label. The desktop sidebar and the mobile bottom navigation bar are unaffected and continue to show icon and label only, with no description.

#### Scenario: The highlighted row shows its description

- **WHEN** navigation search lists results and one row is highlighted (the top hit of a query on the phone)
- **THEN** that row shows its short description after its label, and the other rows show their label only

### Requirement: Page header shows a description matching the active section or child page, and (on mobile) a matching title

On desktop the page header SHALL display a short description matching the most specific active navigation item: if the current route matches a child page (`NavSubItem`) of the active top-level section, that child's own description is shown; otherwise the active top-level section's own description is shown. It sits on the title's own row, right after the title, and is cut short with an ellipsis when the row runs out of room. On mobile the header SHALL show no description; its title (the page picker's page name) follows the same resolution (child's label when a child is active, else the top-level section's own label). On desktop, the header title behaves differently — see the following requirement.

#### Scenario: Header shows the section's title and description on the section's own page

- **WHEN** a user is on a top-level section's own page that has no matching child item (e.g. Home)
- **THEN** on desktop the header shows that section's own label as the title with its description beside it; on mobile the h1 names the section and no description shows

#### Scenario: Mobile header swaps to the child's title and description on a child page

- **WHEN** a user on mobile navigates to a child page of a multi-child section (e.g. `/library/machines-of-war`)
- **THEN** the header title switches to that child's own label (e.g. "Machines of War"), with the section's name above it, and no description shows

#### Scenario: Mobile header title and description update when switching between sibling child pages

- **WHEN** a user on mobile switches from one child page to a sibling child page within the same section (e.g. `/library/characters` to `/library/machines-of-war`), by any means (the header's tab row or page picker, the Menu drawer, or search)
- **THEN** the header title updates to the newly active child's own label

#### Scenario: Desktop header description updates when switching between sibling child pages, independent of the title

- **WHEN** a user on desktop switches from one child page to a sibling child page within the same section (e.g. `/library/characters` to `/library/machines-of-war`), by any means (the section menu or navigation search)
- **THEN** the header description updates to the newly active child's own description, while the header title (or, with the section menu collapsed, its breadcrumb) updates to the active child

### Requirement: Library replaces Lookup in public navigation

The anonymous-available public reference section SHALL be named "Library" and
shall contain these child destinations: "Characters", "Machines of War",
"NPCs", "Raid Bosses", and "Shops". Their destinations SHALL be the
corresponding Library routes (`/library/characters`, `/library/machines-of-war`,
`/library/npcs`, `/library/raid-bosses`, `/library/shops`). The old "Lookup"
section name and singular child labels SHALL not be shown for this public
reference area.

#### Scenario: Desktop navigation presents the Library hierarchy

- **WHEN** a user opens Library with its desktop section menu expanded
- **THEN** it presents Library and the five Library child destinations with
  their Library routes

#### Scenario: Mobile navigation presents the Library hierarchy

- **WHEN** a user opens the mobile menu drawer or views the Library header
  child picker
- **THEN** it presents Library and the five Library child destinations with
  their Library routes

#### Scenario: Navigation search finds Library destinations

- **WHEN** a user searches for "Library", "Characters", "Machines of War",
  "NPCs", "Raid Bosses", or "Shops"
- **THEN** the matching Library destination appears with its localized
  description and opens its Library route when selected

### Requirement: Library naming is consistent across application context

The application SHALL use localized Library names and descriptions consistently
in page headers, desktop breadcrumbs, browser titles, landing-page links,
Joyride navigation guidance, and applicable in-repository documentation. A
Library child route SHALL show the matching plural child name and description
for its active route.

#### Scenario: Active Library page updates its contextual labels

- **WHEN** a user opens `/library/machines-of-war`
- **THEN** the active navigation context, page header or desktop breadcrumb,
  browser title, and page description identify the section as Library and the
  child page as Machines of War

#### Scenario: Localized navigation has no stale public Lookup label

- **WHEN** the app is displayed in any supported locale
- **THEN** the public reference navigation and its contextual copy use that
  locale's Library terminology rather than the former Lookup terminology

### Requirement: Entering a section navigates to its last-visited child on desktop, defaulting to a fixed default child on first entry

For a top-level section with more than one child page, activating that section's entry point in the desktop sidebar SHALL navigate to the child route the user most recently visited within that section during the current session. Before the user has visited any child of that section in the session, it SHALL navigate to that section's existing default child route. For the Plan section (route prefix `/plan`), that default child route is the fixed Goals route `/plan/goals`; it does not depend on projects. Every other section's default child route remains the fixed route it is today, unaffected.

This applies to the desktop sidebar only. On mobile, sections reachable via the drawer already expose every child page as its own direct link, so there is no hidden default to resolve there, and the Plan section's primary bottom-bar entry resolves to `/plan/goals` every time it is activated — mobile has no last-visited-child memory, so every activation is a "first entry." It also applies only to sections with more than one child route on desktop — a section with a single child route continues to navigate to its existing default/index route unchanged.

#### Scenario: First entry into a multi-child section uses its default child

- **WHEN** a user who has not visited any Library page this session clicks the Library entry in the desktop sidebar
- **THEN** they land on Library's existing default child page (Characters)

#### Scenario: Re-entering a multi-child section returns to its last-visited child

- **WHEN** a user views `/library/machines-of-war` (via the section menu, the mobile drawer, or search), then navigates to a different top-level section, then clicks the Library entry in the desktop sidebar
- **THEN** they land on `/library/machines-of-war`, not Library's default child

#### Scenario: Directly visiting a child route counts as visiting it

- **WHEN** a user opens a child route directly (e.g. via a bookmark, search, the mobile drawer, the mobile header's own tab row, or the desktop section menu) without first clicking the section's desktop sidebar entry
- **THEN** that route is recorded as the section's last-visited child for the remainder of the session, so a later desktop sidebar click into that section honors it

#### Scenario: Last-visited child survives a page reload within the same session

- **WHEN** a user visits `/library/machines-of-war`, reloads the page (staying in the same browser tab), then clicks the Library entry in the desktop sidebar
- **THEN** they land on `/library/machines-of-war`, not Library's default child — the last-visited child is not lost on reload

#### Scenario: Single-child sections keep their existing default on desktop

- **WHEN** a user clicks the Guild entry (single child route) in the desktop sidebar
- **THEN** they land on that section's existing default route, unaffected by last-visited-child behavior

#### Scenario: Dailies follows the same multi-child behavior as any other section

- **WHEN** a user visits `/dailies/guild-raids` (via the section menu, the mobile drawer, or search), then navigates to a different top-level section, then clicks the Dailies entry in the desktop sidebar
- **THEN** they land on `/dailies/guild-raids`, not Dailies' default child (`/dailies/raids`) — Dailies is not special-cased once it has more than one child route

#### Scenario: Plan's default is Goals

- **GIVEN** the user has not visited any Plan child page this session
- **WHEN** the user activates the Plan entry (desktop sidebar first entry, or the mobile bottom-bar entry)
- **THEN** they land on Goals (`/plan/goals`) regardless of the account's projects

#### Scenario: Plan's default does not wait for projects

- **GIVEN** the account's projects are still loading, failed to load, or do not exist
- **WHEN** the user activates the Plan entry
- **THEN** they land on `/plan/goals` immediately, with no project-dependent redirect or loading route

#### Scenario: Plan's last-visited-child memory still overrides the default on desktop

- **GIVEN** the user has visited Projects (`/plan/projects`) earlier this session
- **WHEN** the user clicks the Plan entry in the desktop sidebar
- **THEN** they land on Projects, not Goals — last-visited-child memory takes precedence over the default, the same as it would for any other section's fixed default

### Requirement: The shared page header hosts each section's child-page picker

On mobile, each top-level section that has child pages (`NavItem.children`) SHALL expose them via a routed tab row directly beneath the header's title and description. This applies to every multi-child section, including Dailies and Plan (whose children are Goals, Projects, Insights, Schedule, and Event shop). No child page renders a further level of tabs inside its own content.

On desktop, a section's child pages are listed in the desktop section menu (see the persistent desktop section menu requirement), and the desktop header shows only the active page's title while that menu is expanded. While the section menu is collapsed, the header adds a reopen button and a "{Section} /" path whose section name opens a list of the section's pages (see the header title requirement); the header never renders a tab row. On mobile, the menu drawer also lists a section's child pages, per the drawer requirement — that duplication with the mobile header's tab row is intentional.

#### Scenario: The header's child-picker lists all of a section's child pages

- **WHEN** a user is on any page within a section that has child pages, on mobile
- **THEN** the shared header shows a tab row listing every child page of that section directly beneath the title and description, and allows switching between them, and no separate tab row is rendered within the page's own content

#### Scenario: Desktop header offers a page list only while the menu is collapsed

- **WHEN** a user is on any page within a section that has child pages, on desktop
- **THEN** with the section menu expanded the shared header shows only the page title and, on the same row, the active page's description; with the menu collapsed it also shows the reopen button and the "{Section} /" path, whose section name opens the section's page list; no tab row is rendered in the header in either state

#### Scenario: No third-level tab row anywhere

- **WHEN** a user is on `/dailies/raids` or `/plan/schedule`, on either platform
- **THEN** the page's own content renders no Today/Plan or other sub-tab row beneath the header

#### Scenario: Activating a tab returns from a route nested below a child page that has its own landing page

- **WHEN** a user is on a route nested below a child page whose own path is a landing page — a Library raid boss's detail route — and activates that child page's tab, on mobile
- **THEN** that child page's tab is shown as the active one, and the user is taken to the child page's landing screen: the raid-boss picker

#### Scenario: Activating a tab does nothing for a child page with no landing page of its own

- **WHEN** a user is on a route nested below a child page whose own path canonicalizes to a specific entity — a Library character, Machine of War, or NPC detail route — and activates that child page's tab, on mobile
- **THEN** no navigation occurs and the user stays on the page they were on

#### Scenario: Activating a tab adds one history entry

- **WHEN** a user activates a tab that takes them somewhere — a different child page, or the landing page of the child page they are nested below — on mobile
- **THEN** exactly one history entry is added, and a single Back press returns them to the page they activated the tab from

#### Scenario: Activating the tab of the exact current page does nothing

- **WHEN** a user is on a child page's own path and activates that page's tab, on mobile
- **THEN** no navigation occurs and the user stays on that page

### Requirement: Navigation search includes quick actions on desktop and mobile

Desktop navigation search and mobile Menu search SHALL include a Quick actions group. The action order SHALL be Create Goal, Create Project, Sync with Tacticus, Send feedback, Report a bug, Tour this page, Switch theme, Account settings and Sign out, subject to eligibility; a guest gets Sign in and Sign up instead of the account actions. Report a bug, Switch theme, Account settings and Sign out SHALL be listed only when a query matches them. Each action SHALL show an icon, localized label, and short description; Sync SHALL show when the last sync happened in place of its description. An empty query SHALL show the eligible actions that are not search-only, before the route hierarchy: as rows on desktop, and as one scrolling row of chips above the list on the phone. Queries SHALL match actions with the same ranking as pages (label, keywords, description); API SHALL match sync. Actions and pages SHALL be ranked separately, and the group holding the better match SHALL come first, Quick actions first on a tie; on the phone, matching actions show as rows and the chips are hidden. Empty groups SHALL be omitted, and no-results feedback SHALL appear only when both groups have no matches.

#### Scenario: Desktop search includes actions

- **WHEN** a signed-in desktop user opens top-bar search or presses Ctrl/Cmd+K on a page with a tour
- **THEN** Create Goal, Create Project, Sync with Tacticus, Send feedback and Tour this page appear before Pages with the search input focused

#### Scenario: Mobile Menu shows actions as chips

- **WHEN** a signed-in mobile user opens Menu on a page with a tour
- **THEN** the same actions appear as a row of chips above the list, and a disabled chip says why in place of its label

#### Scenario: Search-only actions appear when searched for

- **WHEN** a signed-in user searches for "bug", "dark" or "log out"
- **THEN** Report a bug, Switch theme or Sign out, respectively, is listed, and none of them is listed with an empty query

#### Scenario: Sync says when it last ran

- **WHEN** a signed-in user's planner last synced 15 minutes ago
- **THEN** the Sync with Tacticus row reads "Last synced 15 minutes ago" in place of its description

#### Scenario: Sync is discoverable by API

- **WHEN** a signed-in user searches for API with surrounding whitespace or different letter case
- **THEN** Sync with Tacticus appears

#### Scenario: No matching results

- **WHEN** no eligible action or page matches a query
- **THEN** one localized no-results message appears without empty group headings, with a Clear search button that empties the field

#### Scenario: Localized search

- **WHEN** the active language changes
- **THEN** action labels, descriptions, group names, disabled explanations, and search matching use that language

### Requirement: Quick actions follow current availability

Create Goal, Create Project, and Sync with Tacticus SHALL be hidden for signed-out users, who SHALL instead get Sign in and Sign up actions first, described by what an account opens up and disabled with an explanation while a sign-in interaction is running. Feedback SHALL be available to signed-in and anonymous users when the widget is ready, otherwise visible but disabled with an unavailable explanation. Tour this page SHALL be hidden without a registered page tour and disabled with an explanation while a tour is running. Sync SHALL remain visible but disabled while syncing and expose current progress/status. Eligibility SHALL be checked again at activation; stale results MUST NOT bypass authentication or running-state guards. Disabled actions SHALL NOT close search or execute.

#### Scenario: Guest search

- **WHEN** an anonymous Library user opens search
- **THEN** creation/sync actions are absent, Sign in and Sign up come first, feedback is present, and page tour appears only if that page has a tour

#### Scenario: Sync in progress

- **WHEN** a sync is running while search is open
- **THEN** its matching action is disabled with status and cannot start another sync

#### Scenario: Page without a tour

- **WHEN** search is opened on a page without registered tour steps
- **THEN** Tour this page is absent and is not replaced by the general app tour

#### Scenario: Running tour

- **WHEN** a tour is already running
- **THEN** Tour this page is disabled and cannot start a second tour

#### Scenario: Session changes while search is open

- **WHEN** authentication is lost before a creation or sync action is dispatched
- **THEN** the action does not execute and its eligibility is updated

#### Scenario: Widget unavailable

- **WHEN** the feedback widget is not ready or is blocked from loading
- **THEN** Submit Feedback remains discoverable but disabled with an explanation instead of closing search and silently doing nothing

### Requirement: Quick actions launch existing flows without changing page context

Activating an enabled action SHALL close and reset search before launching its target exactly once. It SHALL preserve the current route and page state, except for navigation inherently required by existing authentication recovery. Create Goal SHALL use the current global creation behavior, including active Goals project scope/defaults. Create Project SHALL open a blank project form on the current page and use existing validation, persistence, feedback, and cache refresh behavior. Successful project creation SHALL close its form without navigation; cancellation SHALL not create a project. Sync SHALL invoke the existing sync operation with existing retry/reauthentication behavior. Submit Feedback SHALL open the existing widget without posting feedback. Tour this page SHALL start the current page's registered tour, not the general app tour. Opening search or typing SHALL execute nothing.

#### Scenario: Goal creation retains project scope

- **GIVEN** a signed-in user is viewing Goals scoped to a project
- **WHEN** they choose Create Goal in search
- **THEN** the normal creation form opens with the same project preselection as the global Create Goal button and no goal is saved automatically

#### Scenario: Project creation from another page

- **WHEN** a signed-in user chooses Create Project from Library search
- **THEN** a blank project form opens over Library, and saving creates the project and refreshes project data without navigating away

#### Scenario: No projects or failed list query

- **WHEN** a signed-in user launches Create Project with no projects or while the project list has failed to load
- **THEN** the blank form remains available; save failures retain the form and entered values for retry using existing error handling

#### Scenario: Cancel creation

- **WHEN** the user cancels a quick-action creation form
- **THEN** no record is created and the underlying page remains in its previous state

#### Scenario: Feedback requires separate submission

- **WHEN** Submit Feedback is selected
- **THEN** the widget opens and the user must compose and submit feedback themselves

#### Scenario: Start the current page tour

- **WHEN** Tour this page is selected
- **THEN** search closes before the first page-tour step starts and the search overlay does not obscure or intercept its targets

#### Scenario: Sync uses existing behavior

- **WHEN** Sync with Tacticus is selected while enabled
- **THEN** exactly one existing sync begins, with its existing progress, failure, retry, and reauthentication behavior

### Requirement: Search action handoff is accessible on both platforms

Navigation search SHALL keep one highlighted row, which ↑/↓ (wrapping), Home/End and the pointer move, while focus stays in the search field. Enter in the field SHALL open the highlighted page or run the highlighted action; a disabled action SHALL NOT be highlighted or run. Actions SHALL also support mobile touch. The search modal SHALL release focus/pointer restrictions before another form/widget/tour opens. Search cancellation SHALL restore focus to its launcher; launched forms SHALL receive focus and return it to the originating search launcher on close when still present. Sync SHALL return focus to the launcher while existing status reports progress. Reopening search SHALL start with an empty query.

#### Scenario: Desktop keyboard activation

- **WHEN** a user opens search with Ctrl/Cmd+K, moves the highlight to Create Project with the arrow keys, and presses Enter
- **THEN** search closes and focus enters one project form with no remaining search focus trap

#### Scenario: Enter opens the top result

- **WHEN** a user types "raids" and presses Enter without moving the highlight
- **THEN** the Raids page opens and search closes

#### Scenario: Mobile action with keyboard visible

- **WHEN** a mobile user filters Menu results with the on-screen keyboard and taps Create Goal
- **THEN** the drawer and keyboard dismiss before the creation surface becomes interactive, and its controls respond to the first tap

#### Scenario: Repeated activation is not replayed

- **WHEN** an action is activated and the search surface closes or rerenders
- **THEN** it is dispatched only once, without duplicate forms or operations

#### Scenario: Search cancellation and reopening

- **WHEN** a user dismisses search with Escape or Close and later reopens it
- **THEN** focus first returns to the launcher and the reopened search query is empty

### Requirement: Desktop header titles the active page and hosts the collapsed section-menu breadcrumb

On desktop, when the active top-level section has child pages, the page header's title SHALL be the active child page's own label, because the section menu beside the page already names the section. Only while the section menu is collapsed SHALL the header additionally show, before the title, a reopen button for the section menu and a "{Section label} /" path, so the location reads "{Section label} / {Active child label}" and the section menu's own header is not repeated. The path's section label SHALL be a button, led by the section's icon and followed by a small down chevron, that opens a dropdown listing the section's child pages in navigation order, grouped and labelled like the section menu, each with its icon and live indicator, the current page marked with a check and `aria-current="page"`; picking a page navigates to it and leaves the section menu collapsed. The title SHALL stay a plain heading, not a link or picker. So a sibling page is one click away while the menu is hidden, besides navigation search and a bookmark/direct link. When the active top-level section has no child pages, the header title SHALL remain the section's own plain label with no breadcrumb and no reopen button.

#### Scenario: Expanded section menu shows only the child title

- **WHEN** a user on desktop is on a child page of a section that has children (e.g. `/plan/goals`) with the section menu expanded
- **THEN** the header title reads "Goals" as plain text with no breadcrumb, and the section menu header reads "Plan"

#### Scenario: Collapsed section menu shows a reopen button and breadcrumb

- **WHEN** a user on desktop hides the section menu on `/plan/goals`
- **THEN** the header, at its left edge, shows a reopen button, a "Plan ⌄ /" path, and the "Goals" title, all on the header's one row, and no other reopen control remains elsewhere

#### Scenario: The breadcrumb's section name lists the section's pages

- **GIVEN** the section menu is collapsed on `/guild/war/offense`
- **WHEN** the user activates "Guild" in the breadcrumb
- **THEN** a dropdown lists Members and Settings under Guild, Damage, Leaderboard and Loops under Guild Raid, and Offense and History under Guild War, with Offense checked as the current page
- **WHEN** the user picks History
- **THEN** the app navigates to `/guild/war/history` and the section menu stays collapsed

#### Scenario: Breadcrumb and title update when the active child changes

- **WHEN** a user on desktop switches from one child page to a sibling child page within the same section, by any means (the section menu, navigation search, or a direct link)
- **THEN** the header title (and the breadcrumb's preceding section, when shown) reflects the newly active child

#### Scenario: A childless section keeps a plain title

- **WHEN** a user on desktop is on a top-level section's own page that has no child pages (e.g. Home)
- **THEN** the header shows only that section's own label as the title, with no breadcrumb separator and no reopen button

### Requirement: Desktop global bar separates global controls from page context

At viewport widths of at least 768px, the application SHALL show a slim global bar above the main rail, section menu, and page header. It SHALL contain app identity on the left, a navigation search launcher in the middle, and at the far right the existing UserJot feedback button followed by account/preferences access. The feedback button SHALL replace any notification control and SHALL keep its existing behavior, label, and unread indicator. Search and account access SHALL no longer appear in the sidebar. The page header SHALL retain the title/breadcrumb, description, and page tour, and SHALL NOT host the language selector, the feedback button, or the public board link (which moves to the account menu as "Roadmap"). The main rail SHALL retain the general tour button, Create Goal and Sync, in that order at its top, above the section entries. The rail SHALL have one fixed width (88px), with no expand/collapse control and no collapsed state. Every rail entry - tour, Create Goal, Sync, and each section - SHALL show its icon centered in an indicator with a short visible label below it: the three tools (tour, Create Goal, Sync) above the divider in a 40px circle, and each section in a 56×32px pill in the caption size (`text-xs`), wrapping to at most two lines at word boundaries and never hyphenated or clipped in any supported locale; the tour's label is "Tour" and Create Goal's is "New goal" (localized), each with its full name in the tooltip and accessible name. The active section's pill is tinted and outlined and its label bold; Create Goal's circle is filled with the primary colour; Sync's circle takes its status colour. On a window 800px (50rem) tall or less the rail SHALL go compact so it fits without scrolling where it can: tighter spacing, and the three tools' labels become screen-reader only (their tooltips and accessible names still name them). The rail SHALL show no scrollbar; when its entries still do not fit, it scrolls with the wheel, trackpad or touch, and its bottom edge fades out so the cut-off entries read as more below. Each rail entry SHALL show a design-system tooltip on hover and focus with its name, its keyboard shortcut where it has one, and its description or status below. Theme and language selection SHALL be inside the account/preferences menu only on desktop, so there is one language control.

#### Scenario: Desktop global controls are present once

- **WHEN** a user views an authenticated desktop page
- **THEN** one global search launcher, one feedback button, and one top-right account trigger are visible, with no sidebar duplicates and no standalone page-header theme, language, or feedback controls

#### Scenario: Feedback button opens the existing widget

- **WHEN** a user activates the global bar's feedback button
- **THEN** the existing UserJot widget opens, and the public board is reachable from the account menu's Roadmap row

#### Scenario: Narrow desktop remains usable

- **WHEN** a desktop viewport is 768px wide and the section menu is expanded
- **THEN** global controls remain reachable without overlap, optional text truncates or hides with accessible labels retained, and wide page content scrolls within its own area rather than stretching the shell

#### Scenario: Mobile shell is preserved

- **WHEN** the viewport is below 768px
- **THEN** the existing mobile header, bottom navigation, drawer, and child-page tabs remain unchanged, the account drawer follows the shared account card layout (see account-menu), and there is no desktop top bar or section column

#### Scenario: The rail labels every entry and never collapses

- **WHEN** a signed-in user views the desktop main rail in English, German, French or Spanish
- **THEN** on a window taller than 800px, Tour, New goal, Sync and every section show their icon with a label below it (the three tools in round buttons, the sections in oval pills), no label is clipped, and there is no control to collapse or expand the rail

#### Scenario: The rail fits a short laptop window

- **GIVEN** a signed-in user on a 1366×650 window
- **WHEN** they view the desktop main rail
- **THEN** Tour, New goal and Sync show as round buttons without visible labels (named by their tooltips), every section still shows its label, and no scrollbar is shown

#### Scenario: A rail that still overflows scrolls without a scrollbar

- **GIVEN** a window too short for even the compact rail
- **WHEN** the user scrolls the rail with the mouse wheel
- **THEN** the hidden entries scroll into view, no scrollbar is drawn, and the rail's bottom edge fades until the last entry is reached

### Requirement: Persistent desktop section menu lists the active section's child pages

On desktop, a section with one or more child pages SHALL expose them in a persistent full-height column, from just under the global bar to the bottom of the viewport, beside the page content. The page header (title or breadcrumb, description, page tour) and route content SHALL sit in the content column to the right of the panel, so an expanded panel pushes the page header right instead of the header spanning above the panel; when the panel is collapsed or absent the header spans the full content width. The column's header row SHALL show the section label at the left and the collapse icon at the right, the whole row being the collapse button, as tall as the page header's row so the section label and page title share a vertical center. Below it, child links SHALL appear in navigation order, visibly mark the active child including nested detail routes. Each child row SHALL lead with its icon (see the navigation icons requirement) and SHALL show no counts. Clicking a child SHALL navigate directly to its route without closing the menu. Collapsing the menu SHALL remove the whole column and release its width - leaving no separate floating control and no icon strip - and the page header SHALL provide the reopen button and the section's page list (see the header title requirement). A childless destination SHALL render neither an empty section column nor any toggle. Each child link SHALL show a design-system tooltip on hover and focus (never a native `title`) with the child's label and, below it, its description - the same layout as the rail's tooltips. The collapse row's tooltip names the action, shows the platform-aware shortcut, and explains that the breadcrumb lists the pages while the menu is hidden. Main rail entries SHALL use tooltips rather than child flyouts and SHALL retain existing section-entry resolution.

#### Scenario: Sibling pages stay visible

- **WHEN** a user visits Plan with its section menu expanded and selects Schedule
- **THEN** Goals, Projects, Insights, Schedule, and Event shop remain visible and Schedule becomes active

#### Scenario: Section rows lead with an icon

- **WHEN** a signed-in user views the Plan section menu
- **THEN** Goals, Projects, Insights, Schedule, and Event shop each render with a leading icon and no count badge

#### Scenario: Rail tools sit at the top of the rail

- **WHEN** a signed-in user views the desktop main rail
- **THEN** the tour button is first, then Create Goal and Sync, all above the section entries, and no control sits at the bottom of the rail

#### Scenario: Rail entries share one axis

- **WHEN** a signed-in user views the desktop main rail
- **THEN** the Sync control's indicator pill has the same size and horizontal center as Create Goal's and every other rail entry's

#### Scenario: Single-child and childless sections

- **WHEN** a user opens Guild and then Home
- **THEN** Guild displays Members in its section menu, while Home displays no section column or section toggle

#### Scenario: Nested route highlights its collection

- **WHEN** a user opens a Library character detail route directly
- **THEN** Library is active in the main rail and Characters is active in the section menu

#### Scenario: Panel is a full-height sibling column of the page header

- **WHEN** a user views Plan with the section menu expanded at a desktop width
- **THEN** the panel extends from below the global bar to the bottom of the viewport, and the page header sits to its right above the page content

#### Scenario: Ctrl/Cmd+B toggles the section menu

- **WHEN** a user on a page whose section has a menu presses Ctrl+B (Cmd+B on macOS), including while an input is focused
- **THEN** the section menu collapses or expands, the main rail is unchanged, the browser default is prevented, and focus moves to the reopen button only if it was inside the panel being hidden

#### Scenario: Ctrl/Cmd+B does nothing on childless pages or the rail

- **WHEN** a user presses Ctrl+B on a page with no section menu (for example Home)
- **THEN** nothing changes and the keypress is not prevented; the main rail has no collapse shortcut on any page

#### Scenario: Shortcut hint is in the collapse row's tooltip

- **WHEN** a user hovers or focuses the expanded section menu's collapse row on desktop
- **THEN** its tooltip shows the platform-aware shortcut ("⌘B" on macOS, "Ctrl+B" elsewhere) beside the action's name, the row itself shows only the section name and the collapse icon so a long name keeps its room, and the row exposes `aria-keyshortcuts`

#### Scenario: Child tooltips name and explain the page

- **WHEN** a user hovers or focuses a child link in the section menu
- **THEN** its tooltip shows the child's label and, below it, its description

#### Scenario: Section menu animates its width

- **WHEN** the section menu is toggled
- **THEN** its column width transitions over about 200ms with linear easing (no transition when reduced motion is preferred), content does not reflow during the transition, and once collapsed its links are inert, hidden from assistive technology, and out of the tab order

#### Scenario: Panel header names the section and collapses it

- **WHEN** a user views an expanded section menu
- **THEN** its header shows the section name and a collapse button

#### Scenario: Keyboard collapse and reopen

- **WHEN** a user activates the section collapse button with the keyboard
- **THEN** the column and its links leave the DOM and tab order, focus moves to the reopen button in the page header, and activating that button restores the column, moves focus to the collapse button, and announces the expanded state accurately

### Requirement: Desktop menu presentation is remembered per device

The desktop section menu SHALL remember whether it is expanded or collapsed on the device, under its own `localStorage` key, and SHALL restore that choice on document load or refresh. Without a saved choice (a new device, a private window, blocked or unreadable storage) it SHALL start expanded. The main rail has no collapsed state, so it stores nothing, and an earlier saved rail choice SHALL be ignored. The app SHALL NOT write a `sidebar_state` cookie, and an older `sidebar_state` cookie left on the device SHALL NOT be a restoration source. The choice SHALL persist across all client-side navigation, including sibling pages, different sections, search navigation, and Back/Forward, and picking a page from the collapsed header's page list. Visiting a childless page or temporarily switching to the mobile layout SHALL NOT reset it. It SHALL NOT change the existing session memory for last-visited section children or persisted theme selection. The section menu's width is not adjustable.

#### Scenario: Refresh restores the choice

- **GIVEN** the section menu has been collapsed
- **WHEN** the user refreshes on a child page
- **THEN** the section menu is still collapsed

#### Scenario: A new device starts from the default

- **GIVEN** no saved menu choice on the device, including when an older `sidebar_state` cookie is present
- **WHEN** the app loads on desktop
- **THEN** the section menu is expanded and the rail shows its labels

#### Scenario: Toggling the menu sets no cookie

- **GIVEN** the desktop layout
- **WHEN** the user expands or collapses the section menu
- **THEN** no `sidebar_state` cookie is written

#### Scenario: Navigation preserves the choice

- **GIVEN** the section menu is collapsed
- **WHEN** the user navigates among Plan children, into Library through search, and Back/Forward
- **THEN** the section menu remains collapsed

#### Scenario: Childless page preserves hidden menu choice

- **GIVEN** the section menu is collapsed
- **WHEN** the user visits Home and returns to a section with children without refreshing
- **THEN** the section menu returns collapsed

#### Scenario: Breakpoint transitions preserve the choice

- **GIVEN** a user has collapsed the section menu
- **WHEN** the viewport shrinks below 768px and returns to desktop without refresh
- **THEN** the choice is retained

#### Scenario: The section toggle leaves the rail unchanged

- **WHEN** the user expands or collapses the section menu
- **THEN** the main rail is unchanged: same width, same labels

### Requirement: Navigation shows a live indicator for an active Home Screen Event

While any Home Screen Event is active (any HSE, not only those with raid-point rules), the HSE navigation entry SHALL show a live indicator in every navigation renderer: the desktop side menu, the collapsed desktop header's page list, the section tabs (mobile tabs), the mobile menu drawer and the desktop navigation dialog. The parent Dailies entry SHALL also show it, so it is visible with the menu collapsed and in the mobile bottom bar. With no active HSE no indicator is shown. The indicator SHALL read as "live now", not as an alert: it uses the green success colour tokens, never red. Beside an entry's label it is a small badge with a green dot and the localized word "Live"; on an icon (the mobile bottom bar and the desktop rail), where a label does not fit, it is a green dot alone. The badge is the shared Live badge that Home's Right now card also uses for live events. The indicator SHALL NOT rely on colour alone: it carries a localized "event live" accessible name that assistive technology announces with the entry, and its pulse animation SHALL be disabled under `prefers-reduced-motion`. Activity is decided in UTC and updates without a reload when an event starts or ends. Search results do not show the indicator.

Assumptions:

- "Active" is the same single active HSE the HSE tab uses; loading and calendar errors show no indicator (never a false positive).

#### Scenario: Active event marks HSE and Dailies on desktop

- **GIVEN** an HSE is active
- **WHEN** the desktop shell renders, with the section menu expanded and again with it collapsed
- **THEN** the HSE entry (in the section menu, the collapsed header's page list, and the navigation dialog) and the Dailies rail entry (a dot on its icon) each show the indicator with the accessible text "event live"

#### Scenario: Active event marks tabs and drawer on mobile

- **GIVEN** an HSE is active
- **WHEN** the mobile shell renders
- **THEN** the HSE tab in the section tab row, the HSE entry in the menu drawer, and the Dailies bottom-bar entry show the indicator with the accessible text

#### Scenario: Non-rule event still shows it

- **GIVEN** the active HSE has no raid-point rule (for example Faction Boost)
- **THEN** the indicator is shown

#### Scenario: No active event

- **GIVEN** no HSE is active, or the calendar is loading or failed
- **THEN** no indicator is shown anywhere

#### Scenario: Reduced motion

- **GIVEN** the user prefers reduced motion
- **THEN** the indicator is shown without a pulse animation

#### Scenario: The indicator reads as live and explains itself

- **GIVEN** an HSE is active
- **WHEN** the HSE tab and the Dailies bottom-bar entry render
- **THEN** the HSE tab shows a green "Live" badge, the Dailies icon shows a green dot, and neither uses red

### Requirement: Events is a top-level authenticated section with Legendary Events as its child

The navigation model SHALL include a top-level **Legendary Events** section at `/legendary-events`, authenticated-only, with `mobilePlacement: "menu"`, after Dailies and before Guild (see the section order requirement). Its children SHALL be resolved at runtime: first the static child **All Events** at `/legendary-events`, which is the landing page; then one child per catalog Legendary Event in hub order (active by run start, then upcoming, then archived alphabetically), labelled with the event unit's localized name and carrying the unit's portrait, at `/legendary-events/:eventId`, with a description naming its lifecycle (active, upcoming or archived) followed by its run date in the device timezone: "Ends <date>" for an active event (the current run's end), "Starts <date>" for an upcoming one (the next run's start), and no date for an archived event or one whose start is to be announced; the page header shows this description. While the catalog read is pending or fails only All Events SHALL be listed. The old `/events`, `/events/legendary-events` and `/events/legendary-events/:eventId` routes SHALL NOT exist and SHALL NOT redirect; they fall through to the app's not-found handling. The section and its static child SHALL carry localized labels and descriptions in every supported locale, be indexed by navigation search, and follow the existing header, breadcrumb, document-title and last-visited-child rules for a section with children; a dynamic child SHALL be indexed by its localized name. The general navigation tour SHALL mention the Legendary Events section on desktop and mobile. `/legendary-events/:eventId` SHALL activate that event's child whatever its lifecycle: active-child resolution picks the matching child with the most specific path, so All Events never shadows an event child.

#### Scenario: Desktop sidebar lists Events

- **WHEN** a signed-in user views the desktop sidebar
- **THEN** Legendary Events appears after My Game and before Guild, and activating it for the first time in the session lands on `/legendary-events`

#### Scenario: Sidebar returns to the last-visited event

- **GIVEN** the user last visited `/legendary-events/astarLysander` in this section
- **WHEN** they activate Legendary Events in the desktop sidebar again
- **THEN** they land on `/legendary-events/astarLysander`, per the last-visited-child rule

#### Scenario: Secondary nav lists active events then All Events

- **GIVEN** Uthar and Farsight are active, Lysander is upcoming and Dante is archived
- **WHEN** a signed-in user opens the Legendary Events section on desktop or the mobile section tabs
- **THEN** the children read All Events, Uthar, Farsight, Lysander, Dante (each event with the unit's portrait, in hub order), with Uthar's description naming it active, Lysander's upcoming and Dante's archived

#### Scenario: No active event

- **GIVEN** no event is active and Lysander is upcoming
- **WHEN** the section's children render
- **THEN** the children read All Events then Lysander; while the catalog read is pending or failed only All Events is listed

#### Scenario: Mobile drawer lists Events, bottom bar does not

- **WHEN** a signed-in mobile user opens the Menu drawer
- **THEN** Legendary Events and its All Events child are listed with descriptions, and the bottom bar is unchanged

#### Scenario: Anonymous users do not see Events

- **WHEN** an anonymous user views the navigation (desktop sidebar or mobile drawer)
- **THEN** Legendary Events is absent, like Plan and Guild, while My Game is present with only its Collection child

#### Scenario: Search finds Legendary Events

- **GIVEN** Uthar is active and Dante is archived
- **WHEN** a user types "uthar" or "dante" into navigation search
- **THEN** the event appears under Legendary Events and selecting it opens its `/legendary-events/:eventId` page; typing "legendary" finds All Events

#### Scenario: Old routes are gone

- **WHEN** a signed-in user opens `/events/legendary-events/astarLysander`, `/events/legendary-events` or `/events`
- **THEN** no Legendary Events page renders and the app's existing not-found handling applies (replace to `/home`)

#### Scenario: Detail route keeps the child active

- **WHEN** a user is on `/legendary-events/votanUthar` and Uthar is active, or on `/legendary-events/bloodDante` and Dante is archived
- **THEN** that event's child is the active tab, and on `/legendary-events` All Events is active

#### Scenario: The event header names the next run date

- **GIVEN** Fabius Bile is upcoming with its next run starting on Nov 8, 2026
- **WHEN** the user opens Fabius Bile's page
- **THEN** the page header description reads "Upcoming Legendary Event · Starts Nov 8, 2026"

#### Scenario: An event with no announced date says so in the hub's words

- **GIVEN** Uthar is upcoming with no announced run start
- **WHEN** the user opens Uthar's page
- **THEN** the page header description reads "Start date to be announced", the same words as its hub card

### Requirement: My Game is the player-state section with Collection as its default child

The navigation model SHALL include a top-level **My Game** section at `/my-game`, in the position the Progress section held, with `mobilePlacement: "menu"`. It SHALL replace the Progress section: there SHALL be no Progress section. Its children SHALL be, in order: **Collection** (`/my-game/collection`), **Onslaught** (`/my-game/onslaught`), **Campaigns** (`/my-game/campaigns`), **Campaign Events** (`/my-game/campaign-events`), **Incursions** (`/my-game/incursions`) and **Teams** (`/my-game/teams`). Collection SHALL be the section's default child: on desktop, the first activation of My Game in a session lands on `/my-game/collection`, after which the existing last-visited-child rule applies; `/my-game` itself SHALL resolve to `/my-game/collection`. The old `/progress`, `/progress/onslaught`, `/progress/campaigns` and `/progress/campaign-events` routes SHALL NOT exist and SHALL NOT redirect; they fall through to the app's existing not-found handling. Every in-app link that pointed to a `/progress/*` route SHALL point to its `/my-game/*` equivalent. The section and each child SHALL carry localized labels and descriptions in every supported locale, be indexed by navigation search, and follow the existing header, breadcrumb, document-title and section-menu rules for a section with children. The general navigation tour SHALL refer to My Game, not Progress, on desktop and mobile.

#### Scenario: Desktop first entry lands on Collection

- **GIVEN** a signed-in desktop user who has not visited My Game in this session
- **WHEN** they activate My Game in the sidebar
- **THEN** they land on `/my-game/collection`, and the section menu lists Collection, Onslaught, Campaigns, Campaign Events, Incursions and Teams in that order

#### Scenario: Desktop returns to the last-visited child

- **GIVEN** a signed-in desktop user last visited `/my-game/campaigns` in this session
- **WHEN** they activate My Game in the sidebar again
- **THEN** they land on `/my-game/campaigns`

#### Scenario: Mobile drawer and tab row

- **GIVEN** a signed-in mobile user
- **WHEN** they open the Menu drawer, or open any My Game page
- **THEN** the drawer lists My Game with Collection, Onslaught, Campaigns, Campaign Events, Incursions and Teams nested beneath it, and a My Game page's header tab row shows those six children

#### Scenario: Old Progress routes are gone

- **WHEN** a signed-in user opens `/progress/onslaught`, `/progress/campaigns`, `/progress/campaign-events` or `/progress`
- **THEN** no My Game page renders and the app's existing not-found handling applies

#### Scenario: Search finds My Game pages

- **WHEN** a signed-in user types "collection", "onslaught" or "teams" into navigation search
- **THEN** the matching child appears under My Game and selecting it opens its `/my-game/*` route

### Requirement: A section can mix anonymous and sign-in-only children

A navigation child SHALL be able to require sign-in independently of its section. For an anonymous user, a section that allows anonymous access SHALL list only its children that allow anonymous access, everywhere children are listed: the desktop section menu, the mobile header tab row, the mobile menu drawer and navigation search. The section's desktop entry point and default-child resolution SHALL only resolve to a child the current user can see. Opening a sign-in-only child's route while signed out SHALL follow the same sign-in handling as any other sign-in-only route. For My Game, Collection SHALL allow anonymous access and Onslaught, Campaigns, Campaign Events, Incursions and Teams SHALL require sign-in, so the My Game section itself SHALL be shown to anonymous users with Collection as its only child. Signing in or out SHALL update which children are listed without a page reload.

#### Scenario: Anonymous user sees My Game with only Collection

- **GIVEN** the user is not signed in
- **WHEN** they view the desktop sidebar, the desktop section menu for My Game, or the mobile Menu drawer
- **THEN** My Game is listed and Collection is its only child; Onslaught, Campaigns, Campaign Events, Incursions and Teams are not listed

#### Scenario: Anonymous search excludes sign-in-only children

- **GIVEN** the user is not signed in
- **WHEN** they type "onslaught" or "teams" into navigation search
- **THEN** no sign-in-only My Game entry is offered, while typing "collection" offers My Game Collection

#### Scenario: Anonymous desktop entry resolves to a visible child

- **GIVEN** an anonymous desktop user
- **WHEN** they activate My Game in the sidebar
- **THEN** they land on `/my-game/collection`

#### Scenario: Anonymous user opens a sign-in-only child directly

- **GIVEN** the user is not signed in
- **WHEN** they open `/my-game/onslaught` or `/my-game/teams` from a bookmark
- **THEN** the app applies its existing sign-in handling for sign-in-only routes and does not render that page

#### Scenario: Mobile tab row for an anonymous user

- **GIVEN** an anonymous mobile user on `/my-game/collection`
- **WHEN** the header renders
- **THEN** the tab row shows only Collection

#### Scenario: Signing in reveals the remaining children

- **GIVEN** an anonymous user on `/my-game/collection`
- **WHEN** they sign in
- **THEN** My Game lists Collection, Onslaught, Campaigns, Campaign Events, Incursions and Teams without a page reload

### Requirement: The Legendary Events section has Master Table and Tier List children

The Legendary Events section SHALL list two more static children, **Master Table** at `/legendary-events/master-table` and **Tier List** at `/legendary-events/tier-list`, in that order directly after All Events and before the per-event children, each with a localized label and description in every supported locale, an icon (table-style and ranking-style), indexing by navigation search, and the section's header, breadcrumb, document-title and last-visited-child rules. Each path SHALL activate its own child and SHALL NOT be treated as an event id. Both children SHALL be listed while the catalog read is pending or failed, like All Events.

#### Scenario: Secondary nav order

- **GIVEN** Uthar active and Lysander and Farsight upcoming
- **WHEN** the Legendary Events section renders
- **THEN** its children read All Events, Master Table, Tier List, Uthar, then the upcoming events in hub order

#### Scenario: Catalog pending

- **WHEN** the catalog read is pending or failed
- **THEN** the children read All Events, Master Table, Tier List

#### Scenario: Search finds the master table

- **WHEN** the user types "master" in navigation search
- **THEN** Master Table is found and opens `/legendary-events/master-table`; typing "tier" finds Tier List

### Requirement: Navigation shows a live indicator for a running Hero Release Event

While an HRE is running, the HRE navigation entry SHALL show the same live indicator as the HSE entry, in the same renderers and with the same accessibility rules. Activity SHALL be decided in UTC, with the HRE tab's own selection of the running HRE. Loading and calendar errors SHALL show no indicator.

#### Scenario: Only an HRE running

- **GIVEN** Zapspitta's HRE is running and no HSE is active
- **THEN** the HRE entry and the Dailies entry show the indicator, and the HSE entry does not

#### Scenario: Neither running

- **GIVEN** no HSE and no HRE is active
- **THEN** no indicator is shown

### Requirement: Navigation shows a live indicator for a running Quest Event

While a quest is running, the Quest navigation entry SHALL show the same live indicator as the HSE and HRE entries, in the same renderers and with the same accessibility rules. The parent Dailies entry SHALL show the indicator while an HSE, an HRE or a quest is running. Activity SHALL be decided in UTC with the Quest tab's own "running" rule. Loading and calendar errors SHALL show no indicator.

#### Scenario: Only a quest running

- **GIVEN** Nubari's quest is running, and no HSE or HRE is
- **THEN** the Quest entry and the Dailies entry show the indicator, and the HSE and HRE entries do not

### Requirement: Navigation sections follow V1's order

The top-level sections SHALL be ordered Home, My Game, Plan, Dailies, Legendary Events, Guild, Library (then UI Kit where it is enabled), mirroring V1's progress, planning, reference flow: Dailies, Legendary Events and Guild split out of V1's Plan menu and follow Plan, and the Library comes last. Every navigation surface (desktop rail, mobile bottom bar and drawer, navigation search) SHALL use this order; the mobile bottom bar shows only its primary sections (Home, Plan, Dailies, Guild) in that relative order.

#### Scenario: Desktop rail order

- **WHEN** a signed-in desktop user views the main rail
- **THEN** the sections read Home, My Game, Plan, Dailies, Legendary Events, Guild, Library

#### Scenario: Mobile drawer order

- **WHEN** a signed-in mobile user opens the Menu drawer
- **THEN** the menu-placed sections read My Game, Legendary Events, Library

### Requirement: Navigation uses the game's own art for icons

The desktop rail and the mobile bottom bar SHALL show each section's lucide glyph, matching the rail's other controls. The mobile drawer and navigation search SHALL show a section's game art, falling back to its lucide glyph when it has no art. Within a section, either every static child SHALL have an icon or none does: game art where the game has a fitting sprite, else a lucide glyph. A section's landing child MAY share the section's art (Plan/Goals, My Game/Collection, Legendary Events/All Events, Guild/Members); no child SHALL share art with its own section otherwise.

#### Scenario: Rail and bottom bar keep lucide glyphs

- **WHEN** a signed-in user views the desktop rail or the mobile bottom bar
- **THEN** each section shows its lucide glyph, not game art

#### Scenario: Section art in the drawer

- **WHEN** a signed-in mobile user opens the Menu drawer
- **THEN** Home shows the home globe, My Game the heroes helmet, Plan the trophy, Dailies the daily-missions scroll, Legendary Events the Legendary Event emblem, Guild the guild banner and Library the inventory chest

#### Scenario: Children without game art use a glyph

- **WHEN** a signed-in user views the Plan section menu
- **THEN** Goals shows the trophy, Insights the forge, and Projects and Schedule a lucide glyph

### Requirement: Signed-out visitors get working entry points instead of account-only controls

Goals and sync need an account, so a signed-out visitor SHALL NOT see Create Goal or Sync with Tacticus anywhere in the shell, and the Create Goal and Sync keyboard shortcuts SHALL do nothing for them. On desktop the global bar SHALL show Sign in and Sign up buttons beside the preferences menu, which holds only preferences, the Roadmap and Changelog rows and the legal links. On mobile the header SHALL keep its Sign in button, and the bottom bar SHALL show the same Home, Plan, Dailies, LE and More as a signed-in user, with a floating Sign up button in place of Sync; a sign-in-only section leads to the sign-in prompt. Every sign-in and sign-up control SHALL use the shared redirect: disabled while an interaction is running, the "checking" label on Sign in while the silent restore runs, and the localized error toast when the redirect cannot start.

#### Scenario: Guest on desktop

- **WHEN** a signed-out visitor opens the Library on desktop
- **THEN** the rail shows no Create Goal or Sync, Ctrl/Cmd+G does nothing, and Sign in and Sign up are visible in the global bar

#### Scenario: Guest on mobile

- **WHEN** a signed-out visitor opens My Game › Collection on a phone
- **THEN** the bottom bar reads Home, Plan, Dailies, LE and More, and a Sign up button floats above it in place of Sync

#### Scenario: Sign-in cannot start

- **WHEN** a guest activates any Sign in button and the redirect fails to start
- **THEN** the authentication error toast is shown

### Requirement: An unknown address shows a not-found page

An address the app does not serve SHALL render a not-found page inside the shell, saying the link may be mistyped or out of date, instead of redirecting silently. It SHALL offer Home to a signed-in user, and the Library and the start page to a guest. While the sign-in state is still resolving, the boot screen SHALL show first.

#### Scenario: Guest follows a stale link

- **WHEN** a signed-out visitor opens `/does-not-exist`
- **THEN** the not-found page shows with links to the Library and the start page

### Requirement: Section children can be grouped

A section's children MAY name a group with its own label key. The desktop section menu and the phone drawer SHALL show a group's label (sentence case, small muted text) above its first child. The page tabs under the header SHALL list only the children of the active child's group. A section with no groups is unchanged.

The Guild section SHALL have two groups: **Guild** (Members, Settings), which needs a registered guild, and **Guild War** (Offense at `/guild/war/offense`, History at `/guild/war/history`), which needs only sign-in. The guild access boundary SHALL wrap only the Guild group's routes.

#### Scenario: Tabs show one group

- **WHEN** a user opens `/guild/war/offense`
- **THEN** the page tabs are Offense and History, and the section menu shows the Guild and Guild War labels above their items

### Requirement: Navigation search highlights one row the same way for keyboard and pointer

The highlighted row SHALL use one style, a tint with an accent edge, whether the keyboard or the pointer moved it. The first row SHALL be highlighted when search opens and after every query change. The current page SHALL show a "You're here" tag instead of an active tint. On the phone, with an empty query, no row SHALL be highlighted and touch SHALL NOT move the highlight. A page row SHALL remain a link, so a modified click (Ctrl/Cmd/Shift/middle) keeps the browser's own behavior.

#### Scenario: The current page is not mistaken for the top result

- **WHEN** a user on Raids opens search and types "guild"
- **THEN** only the first result is highlighted, and Raids, if listed, shows "You're here" without a tint

#### Scenario: Pointer and keyboard share the highlight

- **WHEN** a desktop user hovers a row and then presses ↓
- **THEN** the highlight moves from the hovered row to the next one, with the same style

### Requirement: The desktop navigation search dialog keeps its field in place

The desktop dialog SHALL be anchored near the top of the window, so its search field does not move as the results change. Its title SHALL be for screen readers only. The field SHALL show a search icon and an Esc control that closes the dialog. A footer SHALL show the ↑ ↓ (move), ↵ (open), Esc (close) and Ctrl/⌘ K hints.

#### Scenario: The field stays put while typing

- **WHEN** a desktop user types a query that shrinks the result list
- **THEN** the search field stays at the same position on screen

### Requirement: Navigation search finds game entities

Desktop navigation search and mobile Menu search SHALL also match game entities from the synced game catalog: factions (those of the characters, Machines of War and NPCs, also matched by their id's words, such as "Sisterhood"), characters, Machines of War, NPCs (one per name, as the NPC Library lists them), guild raid bosses and primes, campaigns (one per tier, as the Campaigns Library lists them), and, for a visitor who can open Legendary Events, Legendary Events. Entities SHALL match from two typed characters, by their localized name and the other names players use for them, with the page ranking. Each kind SHALL be its own group, headed by its Library collection's name, listing at most 5 entities with their portrait, best match first. Groups SHALL be ordered with the action and page groups by their best match, actions then pages then entities on a tie. Opening an entity SHALL open its page; opening a faction SHALL open Library › Characters filtered to it. An entity whose page the menu already lists (a running Legendary Event) SHALL NOT be listed again. A catalog dataset that has not synced SHALL add nothing.

#### Scenario: A unit name finds the unit

- **WHEN** a user searches for "ragnar"
- **THEN** a Characters group lists Ragnar, and choosing it opens `/library/characters/<id>`

#### Scenario: Raid bosses and NPCs

- **WHEN** a user searches for "belis"
- **THEN** an NPCs group lists Belisarius Cawl and a Guild Raid Bosses group lists Belisarius

#### Scenario: A campaign name finds the campaign

- **WHEN** a user searches for "indomitus elite"
- **THEN** a Campaigns group lists Indomitus Elite, and choosing it opens `/library/campaigns/elite1`

#### Scenario: One letter lists no entities

- **WHEN** a user types one letter
- **THEN** no entity group is listed

### Requirement: A unit result leads to a goal or Collection

When a character or Machine of War matches by its own names, the group of the best matching unit SHALL end with "Create goal for <unit>", for a visitor who can create goals, and "Find '<query>' in Collection", for a visitor who can open Collection. The unit's page SHALL stay above them, so Enter opens it. "Create goal for <unit>" SHALL open the new goal form with that unit selected, after search closes, as Create goal does. "Find '<query>' in Collection" SHALL open Collection filtered by the query.

#### Scenario: Create a goal for the unit found

- **WHEN** a signed-in user searches for "calgar" and chooses "Create goal for Calgar"
- **THEN** search closes and the new goal form opens with Calgar selected

#### Scenario: Hand off to Collection

- **WHEN** a user searches for "calgar" and chooses "Find “calgar” in Collection"
- **THEN** Collection opens with its search set to "calgar"

### Requirement: The open unit's page puts its goal first

On a character's or Machine of War's Library page, with an empty query, navigation search SHALL list "Create goal for <unit>" first among the quick actions (first among the phone's chips), for a visitor who can create goals.

#### Scenario: Goal for the unit on its page

- **WHEN** a signed-in user opens navigation search on Bellator's Library page
- **THEN** the first quick action is "Create goal for Bellator"

### Requirement: Navigation search ignores accents

Navigation search SHALL match pages, actions and entities without regard to accents.

#### Scenario: Accent-free query

- **WHEN** a user searches for "uthar"
- **THEN** Ûthar is found

### Requirement: The phone Menu drawer gives the list the height

The Menu drawer SHALL have a one-line header with the title "Menu" and a close button, and no Close button below the list; the handle, a swipe and Escape also close it. The search field SHALL stay at the bottom and SHALL NOT take focus when the drawer opens. While a query is typed, results that fit SHALL sit right above the field, and the keyboard's Go/Enter key SHALL open the highlighted top hit.

#### Scenario: One-line header

- **WHEN** a mobile user opens Menu
- **THEN** the title "Menu" and a close button share one line, and the close button closes the drawer

#### Scenario: Go opens the top hit

- **WHEN** a mobile user types "raids" and presses Go on the keyboard
- **THEN** the Raids page opens and the drawer closes

### Requirement: Navigation search lists recent pages

With an empty query, navigation search on desktop and phone SHALL list the last 3 pages visited, most recent first, before Quick actions, not counting the page being viewed and leaving out pages the visitor can no longer see. Each recent page SHALL show where it sits (its group, else its section). The list SHALL be kept on the device as account data, so sign-out removes it. When the browser refuses storage, the list SHALL still work for the rest of the visit (`browser-storage-resilience`).

#### Scenario: Recent pages at rest

- **GIVEN** a user visited Machines of War, then Raids, then Home
- **WHEN** they open navigation search on Home
- **THEN** Raids and Machines of War are listed under "Recent", in that order, before Quick actions

#### Scenario: Recent pages leave a query alone

- **WHEN** the user types a query
- **THEN** the Recent group is not shown, and matching pages appear only in the ranked results

### Requirement: The Guild section has a Guild Raid group

The Guild section SHALL hold a **Guild Raid** group between its Guild group (Members, Settings) and its Guild War group, listing **Damage** (`/guild/raid/damage`), **Leaderboard** (`/guild/raid/leaderboard`) and **Loops** (`/guild/raid/loops`) in that order. Each SHALL carry a localized label and one-line description in every supported locale, art or an icon, and search keywords including "gr" and "guild raid". The page header SHALL show the active page's label and description, and on mobile the section tabs SHALL list the group's pages. The group follows the section's existing last-visited-child, breadcrumb and document-title rules. Slice 6 adds its remaining pages to the same group.

#### Scenario: Active page

- **WHEN** a member is on `/guild/raid/loops`
- **THEN** the Guild section menu marks Loops as active under Guild Raid, and the mobile section tabs show Damage, Leaderboard and Loops

#### Scenario: Search

- **WHEN** a member searches "leaderboard"
- **THEN** the Guild Raid Leaderboard is among the results, with "Guild Raid" as its breadcrumb

### Requirement: A faction query lists the faction's units

From three typed characters, when the query matches a faction's name at the start of a word, navigation search SHALL also list that faction's characters, Machines of War and NPCs in their groups, after the units matched by their own names. When the query matches one faction better than every other, every unit of that faction SHALL be listed, past the limit of 5 per group; otherwise the limit applies. A faction row SHALL show the faction's emblem and, on the highlighted row, how many characters, Machines of War and NPCs it has.

#### Scenario: Black Legion lists its units

- **WHEN** a user searches for "black legion"
- **THEN** a Factions group lists Black Legion, and the Characters, Machines of War and NPCs groups list every Black Legion unit

#### Scenario: Several factions keep the limit

- **WHEN** a user searches for "black"
- **THEN** the Factions group lists Black Legion and Black Templars, and the Characters group lists at most 5 of their characters

### Requirement: The phone header carries the page picker or the logo, and shrinks on scroll

Below 768px the header SHALL be one 4rem row. On a page in a section with child pages it SHALL show the page picker (the section's name over the page's name with a chevron, opening the sheet of the section's pages), then the section's own actions, Feedback and the page tour. On Home, and on a page without a picker, it SHALL show the logo with the Beta (or Staging) badge and no "Planner" word; Home's h1 stays for screen readers only. A signed-in user's Home header SHALL show Feedback, What's new (with its unread dot), the page tour and the account avatar, which opens the account sheet; the avatar SHALL NOT carry an unread dot. A signed-out visitor SHALL get Sign in and the preferences button instead of Feedback, What's new and the avatar. The header SHALL have no Menu (☰) button and no description line. Once the page scrolls down past 3rem the row SHALL shrink to 3rem and the picker's section caption SHALL hide, and it SHALL grow back near the top; sticky strips follow the header's actual height. Shrinking or growing SHALL NOT move the page under the header or change the page's height (the header keeps the 1rem it gives up as a bottom margin).

#### Scenario: Home header

- **WHEN** a signed-in user opens Home on a phone
- **THEN** the header shows the logo, the Beta badge, Feedback, What's new, the page tour and the avatar, and no Menu button

#### Scenario: Section page header

- **WHEN** a signed-in user opens Guild > Members on a phone
- **THEN** the header shows the page picker reading Guild over Members, Feedback and the page tour, and no avatar

#### Scenario: Scrolled header

- **WHEN** the user scrolls a section page down
- **THEN** the header row shrinks to 3rem and only the page's name shows in the picker

#### Scenario: The page does not jump when the header shrinks

- **WHEN** the user scrolls a section page past the point where the header shrinks, or back to the top where it grows
- **THEN** the content under the header stays where it was on screen and the page's height does not change

### Requirement: A phone page shows at most one tab row

Below 768px the section tab row SHALL show under the header only on a page without its own top-level tabs. A page whose top-level views are tabs (an LE event, Survival, Event shop, the Campaign Events planner, Library Shops, Raid bosses, the Tier list, Inventory, Items, Guild settings, a Library unit page) SHALL drop the section row, and its sibling pages SHALL be reached from the header's page picker. Tabs inside a card, region or dialog SHALL NOT count. An LE event page SHALL still let the header scroll away.

#### Scenario: A page without tabs keeps the section row

- **WHEN** a user opens Plan > Goals on a phone
- **THEN** the section tab row shows under the header

#### Scenario: A page with its own tabs drops the section row

- **WHEN** a user opens an LE event page on a phone
- **THEN** only the event's own tabs show, and the other LE pages are in the header's page picker

### Requirement: The phone bottom bar is a floating pill with More and a Sync button

Below 768px the bottom bar SHALL be a floating rounded pill with Home, Plan, Dailies and LE in that order, each with a lucide glyph above a short label (a trophy for LE), and a separate round More button at its right that opens the Menu sheet. The active slot SHALL be marked by a bold label in the primary colour; More SHALL be marked on any page that none of the four slots covers. LE SHALL open the running Legendary Event's page while one is live, and All events while none is. A signed-in user SHALL get a round Sync button floating above the bar at the right, keeping its status disc, countdown ring and cooldown; a signed-out visitor SHALL get a Sign up button there. The bar SHALL have no Create goal slot. Floating action bars and the back-to-top button SHALL stay clear of the Sync button, and a page that hides the bar SHALL hide the Sync button too.

#### Scenario: Signed-in bar

- **WHEN** a signed-in user opens any page on a phone
- **THEN** the pill shows Home, Plan, Dailies and LE, More sits at its right, and the Sync button floats above it

#### Scenario: More opens the Menu

- **WHEN** a user taps More
- **THEN** the Menu sheet opens with its search, recent pages, page tree and action chips

#### Scenario: LE opens the running event or All events

- **WHEN** a signed-in user taps LE on a phone
- **THEN** the running Legendary Event's page opens while one is live, and All events opens while none is

### Requirement: Tapping the open section's tab goes back to the top

On the phone bottom bar, tapping the tab of the section that is already open SHALL scroll the page back to its top and stay on it: smoothly, or at once when the user prefers reduced motion. When the page is already at its top and is not the section's first page, or is that page narrowed by its address (Goals of one project), the tap SHALL open the section's plain first page. At the top of the plain first page the tap SHALL do nothing and SHALL NOT add a history entry. A section's first page is the one its tab opens: Goals for Plan, Raids for Dailies, and for LE the running Legendary Event's page while one is live and All events while none is. The tap SHALL be reported as `mobile_nav_tapped` in every case. A tap on another section's tab SHALL open that section, however far the page is scrolled. While another section is still loading, a tap on the section on screen SHALL go back to it instead.

#### Scenario: Scrolled page

- **GIVEN** a user on a phone has scrolled down Plan's Schedule
- **WHEN** they tap Plan
- **THEN** Schedule scrolls smoothly to its top and stays open

#### Scenario: Top of another page of the section

- **GIVEN** a user on a phone is at the top of Plan's Schedule
- **WHEN** they tap Plan
- **THEN** Goals opens

#### Scenario: Top of the first page

- **GIVEN** a user on a phone is at the top of Goals
- **WHEN** they tap Plan
- **THEN** nothing changes, and Back still leads to the page before Goals

#### Scenario: Reduced motion

- **GIVEN** a user who prefers reduced motion has scrolled down Home
- **WHEN** they tap Home
- **THEN** the page jumps to its top without an animation

#### Scenario: Goals of one project

- **GIVEN** a user on a phone is at the top of Goals opened for one project
- **WHEN** they tap Plan
- **THEN** Goals opens with every goal

#### Scenario: Changing their mind while a section loads

- **GIVEN** a user on Goals tapped Dailies and it is still loading
- **WHEN** they tap Plan
- **THEN** Goals opens and Dailies does not
