## MODIFIED Requirements

### Requirement: Unit sets

The page SHALL offer three unit sets: **All** (every allowed unit), **Unlocked** (units the synced roster owns) and **In teams** (units with at least one team in a selected event's plan). In In teams, a unit's points on a lane SHALL count defeat-all plus only the objectives its teams on that lane cover and it satisfies: the union over its non-reserve memberships of each team's stored covered objectives that its current members still derive. A unit that is only a reserve on a lane SHALL count defeat-all there and no objectives. The default unit set SHALL be In teams when any plan of the selected events has a team and the new characters filter is off, otherwise All; the default SHALL be re-derived when the selected events change only while the user has not picked a unit set.

#### Scenario: Worked example, In teams

- **GIVEN** Lysander is the only selected event, mode All, and Lysander's plan has Gamma team "Assault" with Dante as a member and stored objectives Min 3 Hits and Rapid Assault (both still derived), and no Alpha team holding Dante
- **WHEN** the unit set is In teams
- **THEN** Dante's row is listed with Lysander's cell showing 1 team (Gamma) and (31 + 60 + 80) × 18 = 3,078 points; Alpha contributes nothing because no Alpha team holds him

#### Scenario: Default follows the plans

- **GIVEN** no plan of the selected events has a team
- **WHEN** the page opens without `units` in the URL
- **THEN** the unit set is All; after the user adds Uthar, whose plan has a team, it becomes In teams

#### Scenario: Unlocked needs a roster

- **GIVEN** the roster could not be read
- **WHEN** the controls render
- **THEN** Unlocked is disabled with "Sync your roster" and the other sets work

### Requirement: Event selection and URL state

The event picker SHALL list every catalog Legendary Event in hub order: active and upcoming events first, then, below a divider, archived events. The default selection SHALL be every active and upcoming event. The selected events, unit set, points mode, sort, name search and new characters filter SHALL be kept in the URL query (`events`, `units`, `points`, `sort`, `q`, `new`); a missing or invalid value SHALL fall back to its default and an unknown event id SHALL be dropped. The state SHALL NOT be shared with the event pages and SHALL NOT be stored outside the URL. A name search SHALL keep rows whose localized unit name contains the query, case-insensitively.

#### Scenario: Default selection

- **GIVEN** Uthar active, Farsight and Lysander upcoming, and Fabius Bile upcoming
- **WHEN** the page opens without query parameters
- **THEN** all four are selected, and any archived event the catalog serves is listed unselected below the divider

#### Scenario: Shared link restores the view

- **WHEN** the user opens `/legendary-events/master-table?events=tauFarsight,votanUthar&units=unlocked&points=all&sort=tauFarsight`
- **THEN** Farsight and Uthar are selected, Unlocked and All are active, and rows are sorted by Farsight

#### Scenario: No event selected

- **WHEN** the user unticks every event
- **THEN** the table is replaced by "Pick at least one event"

#### Scenario: Nothing matches

- **WHEN** the search and unit set leave no row
- **THEN** "No unit matches" shows with a Clear search action

### Requirement: Desktop and mobile layouts

The master table SHALL use no data grid and no persisted column layout.

#### Scenario: Desktop layout

- **WHEN** the page renders at or above 768px
- **THEN** a controls row (search, a **Filters** button holding the new characters switch, the Units set and the labelled **Events** picker, with a badge counting each one that differs from its default, then the points mode) sits above a table whose first column (portrait, name, rarity and rank) stays visible while the table scrolls horizontally inside its container; a Total group follows, then one group per selected event headed by the event unit's portrait and name; clicking an event header sorts by that event and clicking Total restores the default; the page itself never scrolls horizontally

#### Scenario: Mobile layout

- **WHEN** the page renders below 768px
- **THEN** the toolbar holds the search and a Filters button (the new characters switch, the Units set and the labelled Events picker, in a bottom sheet) in one Find row, and a View button that opens a bottom sheet with the points mode and a Sort by select; each unit is a card with portrait, name, rarity and rank and total, and one line per selected event, led by the event unit's portrait, such as "Lysander · 5,774 · 5 objectives" (In teams: "Lysander · 1 team · Gamma"); the first 10 units show, then a "Show all" button; nothing scrolls horizontally

### Requirement: Master table tour and analytics

The page SHALL have a Joyride tour targeting, in order, the controls, the Filters button (which holds the event picker), the points mode (on mobile the View button that holds it) and the first row, with the same steps on desktop and mobile and localized copy in en/de/es/fr. The page SHALL record `legendary_event_master_table_viewed` (eventCount, unitSet, pointsMode) once per visit and `legendary_event_master_table_changed` (control `events` | `unitSet` | `pointsMode` | `sort` | `onlyNew`, with the new value, `on` / `off` for `onlyNew`, or eventCount) on each control change.

#### Scenario: Tour on mobile

- **WHEN** the tour starts below 768px
- **THEN** the steps highlight the toolbar, the Filters button, the View button and the first unit card

#### Scenario: Tour on desktop

- **WHEN** the tour starts at or above 768px
- **THEN** the steps highlight the controls row, the Filters button, the points mode control and the first table row, each visible when its step shows

## ADDED Requirements

### Requirement: Cells show which objectives a unit meets

In the All and Unlocked unit sets, each event's cell SHALL show, beside or under the objectives count, one line per lane that allows the unit, in lane order: the lane's name, then the icon of each of the lane's objectives in catalog order, at full strength when the unit meets it and faded when it does not. A lane that does not allow the unit SHALL have no line. The met objectives SHALL be available as text to assistive technology. The In teams unit set SHALL keep its teams and lanes instead.

#### Scenario: Dante in Lysander

- **GIVEN** Lysander is selected and the unit set is All
- **WHEN** the table renders
- **THEN** Dante's Lysander cell has an Alpha line with Flying and No Resilient met and a Gamma line with No Bolter, Min 3 Hits and Rapid Assault met, five faded icons in all, and no Beta line (No Imperials)

#### Scenario: Naming the icons on desktop

- **WHEN** the pointer is over a lane's line
- **THEN** a tooltip lists the lane's objectives, each with its icon, name and whether the unit meets it

#### Scenario: Naming the icons on mobile

- **WHEN** the player taps an event's icons on a unit card
- **THEN** a popover lists the objectives of each lane that allows the unit, each with its icon, name and whether the unit meets it

### Requirement: The new characters filter

The Filters panel SHALL offer a switch "New in <version>", where the version is the `major.minor` of the catalog's game version. While on, the table SHALL list only the characters whose `addedInVersion` equals that version, on top of the unit set and the name search. The switch SHALL be hidden, and `new=1` in the URL ignored, when the game version is unknown or no character has that version. Clear filters SHALL turn it off.

#### Scenario: New in 1.45

- **GIVEN** the catalog's game version is `1.45.68.3243`, and Reszan and Grimaldus have `addedInVersion` `1.45` and Obael `1.44`
- **WHEN** the player turns on "New in 1.45"
- **THEN** the table lists Reszan and Grimaldus only, the URL has `new=1` and the Filters badge counts it

#### Scenario: Default unit set with new characters

- **GIVEN** a selected event's plan has a team and the player has not picked a unit set
- **WHEN** the filter is on
- **THEN** the unit set is All, so new characters without a team are listed

#### Scenario: A version without new characters

- **GIVEN** no character has the current version
- **WHEN** the Filters panel opens
- **THEN** it has no "New in" switch, and a link with `new=1` lists every unit
