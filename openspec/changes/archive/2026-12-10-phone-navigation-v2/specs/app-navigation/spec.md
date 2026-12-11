## ADDED Requirements

### Requirement: The V2 phone navigation ships behind a staging-only build flag

The phone navigation SHALL switch to the V2 header and bottom bar only in a build with `VITE_MOBILE_NAV_V2` set to `true`, which only the staging environment file sets. Every other build SHALL keep today's phone header, section tab row and bottom bar. Desktop is unaffected either way.

#### Scenario: Production keeps today's phone navigation

- **WHEN** a user opens the production build on a phone
- **THEN** the header, section tab row and six-slot bottom bar are today's

#### Scenario: Staging shows the V2 phone navigation

- **WHEN** a user opens the staging build on a phone
- **THEN** the V2 header and five-slot bottom bar are shown

### Requirement: The V2 phone header puts the Menu at its left and the section's pages in its title

With the V2 phone navigation, the header SHALL be one 4rem row with a Menu button at its left that opens the Menu drawer. On a page in a section with child pages, the title SHALL show the section's name over the page's name with a chevron, the h1 being the page's name only; tapping the title SHALL open a bottom sheet listing the section's pages in their groups (group labels, icons, live dots, Legendary Event dates) with the current page marked, and picking one SHALL go there, close the sheet and focus the new page's h1. The header SHALL show no description line. The logo SHALL show only on Home (beside the title and the Beta badge, with no picker) and, for a signed-out visitor, on every page. On a staging build the Staging badge SHALL show beside the section name.

#### Scenario: A section page's title opens its pages

- **WHEN** a signed-in user on Guild > Members, on a phone with V2, taps the title
- **THEN** a sheet lists the Guild, Guild Raid and Guild War pages under their group labels with Members marked current, and tapping Settings opens Guild settings and closes the sheet

#### Scenario: Home keeps the logo and Beta badge

- **WHEN** a signed-in user opens Home on a phone with V2
- **THEN** the header shows the Menu button, the logo, "Home" and the Beta badge, and no page picker

#### Scenario: A guest keeps the logo

- **WHEN** a signed-out visitor opens a Library page on a phone with V2
- **THEN** the header shows the Menu button, the logo and the page picker

### Requirement: A V2 phone page shows at most one tab row

With the V2 phone navigation, the section tab row SHALL show under the header only on a page without its own top-level tabs. A page whose top-level views are tabs (an LE event, Survival, Event shop, the Campaign Events planner, Library Shops, Raid bosses, the Tier list, Inventory, Items, Guild settings, a Library unit page) SHALL drop the section row, and its sibling pages SHALL be reached from the header's page picker. Tabs inside a card, region or dialog SHALL NOT count. Sticky page strips SHALL start under the header's actual height, and an LE event page SHALL still let the header scroll away.

#### Scenario: A page without tabs keeps the section row

- **WHEN** a user opens Plan > Goals on a phone with V2
- **THEN** the section tab row shows under the header

#### Scenario: A page with its own tabs drops the section row

- **WHEN** a user opens an LE event page on a phone with V2
- **THEN** only the event's own tabs show, and the other LE pages are in the header's page picker

### Requirement: The V2 phone bottom bar has five slots with Sync in the centre

With the V2 phone navigation, the signed-in bottom bar SHALL show Home, LE, Sync, Plan and Dailies in that order, each with a lucide glyph (a trophy for LE), Sync in the centre keeping its status disc, countdown ring and cooldown. LE SHALL open the running Legendary Event's page while one is live, and All events while none is. It SHALL have no Create goal or Menu slot: the Menu opens from the header, Create goal stays a Menu chip, and the Goals toolbar SHALL show Create goal on phones. Bar labels SHALL use short forms where the full name does not fit (LE, "Synchro", "Quotidien", "Sincro"). A signed-out visitor's bar SHALL show Library, Sign up and My Game.

#### Scenario: Signed-in bar

- **WHEN** a signed-in user opens any page on a phone with V2
- **THEN** the bar shows Home, LE, Sync, Plan and Dailies, and no Create goal or Menu

#### Scenario: LE opens the running event or All events

- **WHEN** a signed-in user taps LE on a phone with V2
- **THEN** the running Legendary Event's page opens while one is live, and All events opens while none is

#### Scenario: Guest bar

- **WHEN** a signed-out visitor opens a Library page on a phone with V2
- **THEN** the bar shows Library, Sign up and My Game

#### Scenario: Create goal on the Goals toolbar

- **WHEN** a signed-in user opens Plan > Goals on a phone with V2
- **THEN** the page toolbar shows Create goal, preselecting the scoped project
