## MODIFIED Requirements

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

### Requirement: The editor keeps its summary and actions in view

The editor SHALL keep the team and the actions in view while the unit list scrolls (`legendary-event-teams`, "The team editor keeps the team beside the unit list"): on a phone the footer holds the team tray (members, reserve, "Team n/5", "n/5 · at least 3" below three, and the clear depth pill) above Cancel and Save team, with Save and add another at the end of the body; on desktop the team panel stays beside the list and the footer holds Save and add another (ghost, at the left), Cancel and Save team.

#### Scenario: Footer while scrolling the picker

- **GIVEN** the editor with four members and a long unit grid
- **WHEN** the user scrolls the grid to the bottom
- **THEN** "Team 4/5", the members, the estimated depth and Save still show, with no scrolling needed to reach them

#### Scenario: Footer on mobile

- **WHEN** the editor opens below 768px
- **THEN** the tray and Cancel and Save team sit above the safe area, the actions have touch targets of at least 44px and the sheet body scrolls underneath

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

## REMOVED Requirements

### Requirement: Picker tiles show remaining points

**Reason**: Create team B (feedback Dec 10) keeps the unit rows lean; the Points left sort still orders by remaining points.

**Migration**: The eligibility leaderboard shows each unit's remaining points; the picker's Points left sort uses them.

### Requirement: Picker tiles fit their objective icons on one line

**Reason**: The picker lists units as rows with no per-unit objective icons (create team B, feedback Dec 10); the chips and the "Meets …" / "Other units" dividers say which units fit.

**Migration**: None.
