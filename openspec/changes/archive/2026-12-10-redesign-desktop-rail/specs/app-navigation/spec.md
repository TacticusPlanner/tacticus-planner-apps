## MODIFIED Requirements

### Requirement: The shared page header hosts each section's child-page picker

On mobile, each top-level section that has child pages (`NavItem.children`) SHALL expose them via a routed tab row directly beneath the header's title and description. This applies to every multi-child section, including Dailies and Plan (whose children are Goals, Projects, Insights, Schedule, and Event shop). No child page renders a further level of tabs inside its own content.

On desktop, a section's child pages are listed in the desktop section menu (see the persistent desktop section menu requirement), and the desktop header shows only the active page's title while that menu is expanded. While the section menu is collapsed, the header adds a reopen button and a "{Section} ›" breadcrumb whose section name opens a list of the section's pages (see the header title requirement); the header never renders a tab row. On mobile, the menu drawer also lists a section's child pages, per the drawer requirement — that duplication with the mobile header's tab row is intentional.

#### Scenario: The header's child-picker lists all of a section's child pages

- **WHEN** a user is on any page within a section that has child pages, on mobile
- **THEN** the shared header shows a tab row listing every child page of that section directly beneath the title and description, and allows switching between them, and no separate tab row is rendered within the page's own content

#### Scenario: Desktop header offers a page list only while the menu is collapsed

- **WHEN** a user is on any page within a section that has child pages, on desktop
- **THEN** with the section menu expanded the shared header shows only the page title and, beneath it, the active page's description; with the menu collapsed it also shows the reopen button and the "{Section} ›" breadcrumb, whose section name opens the section's page list; no tab row is rendered in the header in either state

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

### Requirement: Desktop header titles the active page and hosts the collapsed section-menu breadcrumb

On desktop, when the active top-level section has child pages, the page header's title SHALL be the active child page's own label, because the section menu beside the page already names the section. Only while the section menu is collapsed SHALL the header additionally show, before the title, a reopen button for the section menu and a "{Section label} ›" breadcrumb, so the location reads "{Section label} › {Active child label}" and the section menu's own header is not repeated. The breadcrumb's section label SHALL be a button (with a small down chevron) that opens a dropdown listing the section's child pages in navigation order, grouped and labelled like the section menu, each with its icon and live indicator, the current page marked with a check and `aria-current="page"`; picking a page navigates to it and leaves the section menu collapsed. The title SHALL stay a plain heading, not a link or picker. So a sibling page is one click away while the menu is hidden, besides navigation search and a bookmark/direct link. When the active top-level section has no child pages, the header title SHALL remain the section's own plain label with no breadcrumb and no reopen button.

#### Scenario: Expanded section menu shows only the child title

- **WHEN** a user on desktop is on a child page of a section that has children (e.g. `/plan/goals`) with the section menu expanded
- **THEN** the header title reads "Goals" as plain text with no breadcrumb, and the section menu header reads "Plan"

#### Scenario: Collapsed section menu shows a reopen button and breadcrumb

- **WHEN** a user on desktop hides the section menu on `/plan/goals`
- **THEN** the header, at its left edge, shows a reopen button, a "Plan ⌄ ›" breadcrumb, and the "Goals" title, and no other reopen control remains elsewhere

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

At viewport widths of at least 768px, the application SHALL show a slim global bar above the main rail, section menu, and page header. It SHALL contain app identity on the left, a navigation search launcher in the middle, and at the far right the existing UserJot feedback button followed by account/preferences access. The feedback button SHALL replace any notification control and SHALL keep its existing behavior, label, and unread indicator. Search and account access SHALL no longer appear in the sidebar. The page header SHALL retain the title/breadcrumb, description, and page tour, and SHALL NOT host the language selector, the feedback button, or the public board link (which moves to the account menu as "Roadmap"). The main rail SHALL retain the general tour button, Create Goal and Sync, in that order at its top, above the section entries. The rail SHALL have one fixed width (88px), with no expand/collapse control and no collapsed state. Every rail entry - tour, Create Goal, Sync, and each section - SHALL show its icon centered in a 56×32px indicator pill with a short visible label below it in the caption size (`text-xs`), wrapping to at most two lines at word boundaries and never hyphenated or clipped in any supported locale; the tour's label is "Tour" and Create Goal's is "New goal" (localized), each with its full name in the tooltip and accessible name. The active section's pill is tinted and outlined and its label bold; Create Goal's pill is filled with the primary colour; Sync's pill takes its status colour. Each rail entry SHALL show a design-system tooltip on hover and focus with its name, its keyboard shortcut where it has one, and its description or status below. Theme and language selection SHALL be inside the account/preferences menu only on desktop, so there is one language control.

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
- **THEN** Tour, New goal, Sync and every section show their icon with a label below it, no label is clipped, and there is no control to collapse or expand the rail

### Requirement: Persistent desktop section menu lists the active section's child pages

On desktop, a section with one or more child pages SHALL expose them in a persistent full-height column, from just under the global bar to the bottom of the viewport, beside the page content. The page header (title or breadcrumb, description, page tour) and route content SHALL sit in the content column to the right of the panel, so an expanded panel pushes the page header right instead of the header spanning above the panel; when the panel is collapsed or absent the header spans the full content width. The column's header row SHALL show the section label at the left and the collapse icon at the right, the whole row being the collapse button, with the same top padding as the page header so the section label and page title share a vertical center. Below it, child links SHALL appear in navigation order, visibly mark the active child including nested detail routes. Each child row SHALL lead with its icon (see the navigation icons requirement) and SHALL show no counts. Clicking a child SHALL navigate directly to its route without closing the menu. Collapsing the menu SHALL remove the whole column and release its width - leaving no separate floating control and no icon strip - and the page header SHALL provide the reopen button and the section's page list (see the header title requirement). A childless destination SHALL render neither an empty section column nor any toggle. Each child link SHALL show a design-system tooltip on hover and focus (never a native `title`) with the child's label and, below it, its description - the same layout as the rail's tooltips. The collapse row's tooltip names the action, shows the platform-aware shortcut, and explains that the breadcrumb lists the pages while the menu is hidden. Main rail entries SHALL use tooltips rather than child flyouts and SHALL retain existing section-entry resolution.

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
