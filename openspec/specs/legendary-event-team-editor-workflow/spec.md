# legendary-event-team-editor-workflow Specification

## Purpose

Defines how a Legendary Event team is built quickly in the team editor: filtering and ranking the unit picker by objective, keeping the summary and Save in view, saving several teams in a row, and starting a team from a leaderboard row.

## Requirements

### Requirement: The picker filters and ranks units by objective

The team editor's picker SHALL show the lane's five objectives as multi-select chips (icon, label, score) in one row that scrolls sideways when it does not fit (on desktop too), under the search and above the unit list, none selected by default. While one or more are selected, units that satisfy every selected objective SHALL come first, in the picker's current sort order (see the picker sort requirement), under a "Meets …" divider naming the selected objectives, and the other units SHALL follow dimmed, in the same order, under an "Other units" divider; no unit is hidden by a chip. Each chip SHALL show how many listed units satisfy it together with every chip already selected; a selected chip shows how many satisfy the whole selection. With no chip selected, each counts the units satisfying it alone.

#### Scenario: Two objectives selected

- **GIVEN** the editor on Lysander Alpha where Dante satisfies Flying and No Resilient and another unit satisfies only Flying
- **WHEN** the user selects the Flying and No Resilient chips
- **THEN** Dante is listed under "Meets Flying · No Resilient", before the Flying-only unit, which follows dimmed under "Other units"

#### Scenario: No chip selected

- **WHEN** the editor opens
- **THEN** the list follows the default sort (Power, see the picker sort requirement), no row is dimmed and no divider shows

#### Scenario: Chip counts follow Units: Unlocked

- **GIVEN** 14 units satisfy Flying and 3 of them are locked
- **WHEN** Units: Unlocked is picked
- **THEN** the Flying chip reads 11 and the list shows only the 11 owned units

#### Scenario: Counts follow the selection

- **GIVEN** 14 listed units satisfy Flying, 9 satisfy No Resilient and 5 satisfy both
- **WHEN** the user selects Flying
- **THEN** the Flying chip reads 14 and the No Resilient chip reads 5
- **AND** after also selecting No Resilient both chips read 5

### Requirement: The picker filter composes with the other picker controls

The objective chips SHALL work together with the search field, the Units control (All / Unlocked) and the picker's Goals Preview switch: a unit is listed only when it passes the search and the Units choice; the chips only reorder and dim. Selecting a dimmed unit SHALL be allowed and SHALL update the derived coverage as before. The chips' selection SHALL reset when the editor closes.

#### Scenario: Search with a chip

- **GIVEN** the Melee chip is selected and the search reads "cal"
- **WHEN** the grid renders
- **THEN** only units whose name contains "cal" are listed, those satisfying Melee first

#### Scenario: A dimmed unit can still be picked

- **GIVEN** the Melee chip is selected and a unit that does not satisfy Melee is dimmed
- **WHEN** the user picks it
- **THEN** it joins the team and the derived coverage drops Melee

#### Scenario: Selection resets

- **WHEN** the editor is closed and reopened
- **THEN** no chip is selected

### Requirement: The editor keeps its summary and actions in view

The editor SHALL keep the team and the actions in view while the unit list scrolls (`legendary-event-teams`, "The team editor keeps the team beside the unit list"): on a phone the footer holds the team tray (members, reserve, "Team n/5", "n/5 · at least 3" below three, and the clear depth pill) above Cancel and Save team, with Save and add another at the end of the body; on desktop the team panel stays beside the list and the footer holds Save and add another (ghost, at the left), Cancel and Save team.

#### Scenario: Footer while scrolling the picker

- **GIVEN** the editor with four members and a long unit grid
- **WHEN** the user scrolls the grid to the bottom
- **THEN** "Team 4/5", the members, the estimated depth and Save still show, with no scrolling needed to reach them

#### Scenario: Footer on mobile

- **WHEN** the editor opens below 768px
- **THEN** the tray and Cancel and Save team sit above the safe area, the actions have touch targets of at least 44px and the sheet body scrolls underneath

### Requirement: Save and add another builds teams in a row

When creating a team the editor SHALL offer **Save and add another** beside Save. It saves the team, then clears the members, name and depth for a new team on the same lane while keeping the objective chips, the Units choice, the search text and the Goals Preview switch, and puts focus on the search field; the team list updates behind the editor. It SHALL NOT be offered when editing a team, SHALL be unavailable whenever Save is, and after a failed save SHALL leave the draft as Save does.

#### Scenario: Two teams in a row

- **GIVEN** a valid three-member draft on Alpha with the Flying chip selected
- **WHEN** the user chooses Save and add another
- **THEN** the team is created, the editor stays open with no members, the Flying chip still selected and focus on the search field, and the Alpha list shows the new team

#### Scenario: Editing offers only Save

- **WHEN** the editor opens on an existing team
- **THEN** only Cancel and Save are offered

#### Scenario: Failed save keeps the draft

- **GIVEN** the plan was reloaded by another device
- **WHEN** the user chooses Save and add another
- **THEN** the draft stays, the editor says the save was not applied, and nothing is cleared

### Requirement: Leaderboard rows can start a team

A leaderboard row's actions menu SHALL carry **Add to new team** after Create goal. On a lane leaderboard it SHALL open the team editor for that lane with the unit as the first member. On the cross-lane leaderboard it SHALL list one item per shown lane that allows the unit ("Add to new team on Alpha"). The editor opens as for a suggestion (derived objectives ticked, default name) and nothing is saved until the user saves.

#### Scenario: Lane leaderboard

- **WHEN** the user opens Dante's row menu on the Alpha leaderboard and chooses Add to new team
- **THEN** the editor opens on Alpha with Dante as the first member and his objectives ticked

#### Scenario: Cross-lane leaderboard

- **GIVEN** Dante is allowed on Alpha and Gamma but not on Beta
- **WHEN** the user opens his row menu on the cross-lane leaderboard
- **THEN** the menu lists "Add to new team on Alpha" and "Add to new team on Gamma", and no Beta item

#### Scenario: Locked unit

- **GIVEN** a locked unit
- **WHEN** the user chooses Add to new team
- **THEN** the editor opens with the unit as first member, shown with its locked styling

#### Scenario: The event page tour mentions it

- **WHEN** the event page tour runs
- **THEN** the lane leaderboard step's copy names Add to new team beside Create goal, localized in en, de, es and fr

### Requirement: Picker tiles show each owned unit's strength

The picker SHALL list units as rows (create team B, feedback Dec 10), one column on a phone and two on desktop, each a checkbox (checked while the unit is in the team, or while picking a reserve, while it is the reserve) at least 48px high (52px on a phone). Every row SHALL lead with the Event board's unit chip in its row layout (`legendary-events-hub`): following the unit tile view, a 40px portrait with its rarity badge, its rank icon, the name and the ability levels on its rank colour, and the Healer / Mechanic icon; a locked unit's chip is greyed and reads "Locked"; with no roster only the name and portrait show. The row then shows the unit's goal badge, its Goals Preview marker and its tier marker, and a check mark when it is in the team; a member is outlined in the primary colour, the reserve with a dashed outline and "Reserve". Rows SHALL NOT show estimated clears or points left. With Goals Preview on, the chip reads the preview roster.

#### Scenario: Owned unit at a glance

- **GIVEN** an owned unit at Legendary, Diamond 2 with an estimated clears of 9 on the lane, and Goals Preview off
- **WHEN** its tile renders
- **THEN** its row shows its portrait with the Legendary badge, the Diamond 2 rank icon, its name and its ability levels on the Diamond colour, and no clears figure

#### Scenario: Locked unit

- **WHEN** a locked unit's tile renders
- **THEN** its chip reads "Locked" with no rank or abilities

#### Scenario: Estimates unavailable

- **GIVEN** the horde-mode tier read failed
- **WHEN** an owned unit's tile renders
- **THEN** its chip shows rarity, rank and abilities as usual

#### Scenario: Mobile tile

- **WHEN** the picker renders below 768px
- **THEN** each unit is one full-width row with its chip, goal badge, tier and check on one line

### Requirement: The picker has a Points left / Power sort

The picker SHALL offer a **Sort** with **Power** (default: effective power on the lane and shown roster per `legendary-event-clear-estimates`, descending, locked units at 0, then remaining points, then name) and **Points left** (remaining points, then objectives count, then name). Chips, search and Only unlocked apply on top. The choice SHALL reset when the editor closes and survive Save and add another.

#### Scenario: Sort by power

- **GIVEN** owned units A (effective power 24,753, 1,200 pts left) and B (effective power 13,912, 1,800 pts left)
- **WHEN** the editor opens
- **THEN** A is listed before B; after picking Points left B is listed before A

#### Scenario: Power with a chip

- **GIVEN** Power is selected and the Flying chip is selected
- **WHEN** the grid renders
- **THEN** Flying units come first by power, then the others dimmed by power

#### Scenario: Power estimates unavailable

- **GIVEN** the `unit-power` dataset failed to load
- **WHEN** the picker opens
- **THEN** the Power option is disabled with the reason "Power data unavailable" and the grid uses Points left

#### Scenario: Sort resets

- **WHEN** the editor is closed and reopened
- **THEN** the sort is Power

### Requirement: Picker tiles mark tier and support traits

Every picker row SHALL show, before its check mark, the character's horde-mode tier as a badge in that tier's colour when the tier list places it in a tier; its Healer and Mechanic traits show as icons on its unit chip, as on the Event board. Markers show for owned and locked units alike and carry screen-reader text. While the tier list is unavailable, no badge shows.

#### Scenario: Tiered healer

- **GIVEN** a character in tier S with the Healer trait
- **WHEN** its tile renders
- **THEN** the row shows an "S" badge in the S colour, announced as "Tier S", and its chip the Healer icon

#### Scenario: Untiered mechanic

- **GIVEN** an untiered character with the Mechanic trait
- **WHEN** its tile renders
- **THEN** the row shows no tier badge and its chip the Mechanic icon

#### Scenario: No markers

- **GIVEN** an untiered character with neither trait
- **WHEN** its tile renders
- **THEN** no marker shows

#### Scenario: Locked unit

- **GIVEN** a locked character in tier A with the Healer trait
- **WHEN** its tile renders
- **THEN** it shows the "A" badge and the Healer icon
