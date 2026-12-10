## MODIFIED Requirements

### Requirement: Page header shows a description matching the active section or child page, and (on mobile) a matching title

The page header SHALL display a short description, matching the most specific active navigation item: if the current route matches a child page (`NavSubItem`) of the active top-level section, that child's own description is shown; otherwise the active top-level section's own description is shown. On mobile the description sits beneath the title; on desktop it sits on the title's own row, right after the title, and is cut short with an ellipsis when the row runs out of room. On mobile, the header title follows the same resolution as the description (child's label when a child is active, else the top-level section's own label). On desktop, the header title behaves differently — see the following requirement.

#### Scenario: Header shows the section's title and description on the section's own page

- **WHEN** a user is on a top-level section's own page that has no matching child item (e.g. Home), on either platform
- **THEN** the header shows that section's own label as the title and that section's own description with it (beneath it on mobile, beside it on desktop)

#### Scenario: Mobile header swaps to the child's title and description on a child page

- **WHEN** a user on mobile navigates to a child page of a multi-child section (e.g. `/library/machines-of-war`)
- **THEN** the header title switches to that child's own label (e.g. "Machines of War"), and the description beneath it switches to that child's own description — neither stays fixed to the parent section

#### Scenario: Mobile header title and description update when switching between sibling child pages

- **WHEN** a user on mobile switches from one child page to a sibling child page within the same section (e.g. `/library/characters` to `/library/machines-of-war`), by any means (the header's own tab row, mobile drawer, or search)
- **THEN** the header title and description update to the newly active child's own label and description

#### Scenario: Desktop header description updates when switching between sibling child pages, independent of the title

- **WHEN** a user on desktop switches from one child page to a sibling child page within the same section (e.g. `/library/characters` to `/library/machines-of-war`), by any means (the section menu or navigation search)
- **THEN** the header description updates to the newly active child's own description, while the header title (or, with the section menu collapsed, its breadcrumb) updates to the active child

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
