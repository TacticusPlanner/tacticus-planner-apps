## ADDED Requirements

### Requirement: The phone header carries the page picker or the logo, and shrinks on scroll

Below 768px the header SHALL be one 4rem row. On a page in a section with child pages it SHALL show the page picker (the section's name over the page's name with a chevron, opening the sheet of the section's pages), then the section's own actions, Feedback and the page tour. On Home, and on a page without a picker, it SHALL show the logo with the Beta (or Staging) badge and no "Planner" word; Home's h1 stays for screen readers only. A signed-in user's Home header SHALL show Feedback, What's new (with its unread dot), the page tour and the account avatar, which opens the account sheet; the avatar SHALL NOT carry an unread dot. A signed-out visitor SHALL get Sign in and the preferences button instead of Feedback, What's new and the avatar. The header SHALL have no Menu (☰) button and no description line. Once the page scrolls down past 3rem the row SHALL shrink to 3rem and the picker's section caption SHALL hide, and it SHALL grow back near the top; sticky strips follow the header's actual height.

#### Scenario: Home header

- **WHEN** a signed-in user opens Home on a phone
- **THEN** the header shows the logo, the Beta badge, Feedback, What's new, the page tour and the avatar, and no Menu button

#### Scenario: Section page header

- **WHEN** a signed-in user opens Guild > Members on a phone
- **THEN** the header shows the page picker reading Guild over Members, Feedback and the page tour, and no avatar

#### Scenario: Scrolled header

- **WHEN** the user scrolls a section page down
- **THEN** the header row shrinks to 3rem and only the page's name shows in the picker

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

## MODIFIED Requirements

### Requirement: Mobile menu drawer lists top-level sections with their child pages nested beneath them

The phone Menu drawer, opened from the bottom bar's More button or Home's search field, SHALL list every top-level navigation section, with each section's child pages (if any) shown nested beneath it as direct links.

#### Scenario: Drawer keeps listing child pages

- **WHEN** the mobile menu drawer opens, for a section that has child pages
- **THEN** both the section's own entry and its child pages are shown as direct links in the drawer

#### Scenario: Mobile bottom bar keeps primary destinations unchanged

- **WHEN** the mobile bottom navigation bar renders
- **THEN** it shows Home, Plan, Dailies and LE, and More opens the drawer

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

## REMOVED Requirements

### Requirement: The V2 phone navigation ships behind a staging-only build flag

**Reason**: The flag is gone; every build ships the phone navigation (Severyn, Dec 13 2026).
**Migration**: None. `VITE_MOBILE_NAV_V2` can be dropped from any local env file.

### Requirement: The V2 phone header puts the Menu at its left and the section's pages in its title

**Reason**: The header no longer has a Menu button; More in the bottom bar opens the Menu.
**Migration**: See "The phone header carries the page picker or the logo, and shrinks on scroll".

### Requirement: A V2 phone page shows at most one tab row

**Reason**: Now applies to every build, not only V2.
**Migration**: See "A phone page shows at most one tab row".

### Requirement: The V2 phone bottom bar has five slots with Sync in the centre

**Reason**: Replaced by the floating pill (Home, Plan, Dailies, LE), More and a floating Sync button.
**Migration**: See "The phone bottom bar is a floating pill with More and a Sync button".
