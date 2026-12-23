## Purpose

The Guild Raid History page answers "is my, or our, performance index getting better across seasons?" It shows PI by season against the guild median, as a chart and as a table.

## ADDED Requirements

### Requirement: History charts PI by season

History at `/guild/raid/history` SHALL read `GET guild/raid/history` with the shell's filter and draw "Performance index by season", seasons on the x axis and PI on the y axis. The y axis SHALL cover at least 0.5 to 1.6 and widen when a drawn value lies outside.

- the highlighted player's line, primary colour, 3px
- the guild median, dashed, 2px
- at Whole guild, every other current member, thin and grey at 30% opacity
- a thin solid line at 1.00, labelled "1.00 = guild average"

A legend SHALL name the lines in use. Lines SHALL differ by width or dash as well as colour. Former players SHALL have no line and SHALL NOT be in the picker, but they count in the median and ranks.

Assumptions:

- PI is the API's figure for that player, season and filter: 1.00 is the guild's average hit on the same enemies. It has no unit and compares across seasons only as "against the guild at the time".

#### Scenario: Worked example

- **GIVEN** a Leader who picked A, with A at 1.17 in season 114 and 1.21 in 115, and medians 0.96 and 1.00
- **WHEN** History renders
- **THEN** A's line runs from 1.17 to 1.21 in the primary colour, the median is dashed from 0.96 to 1.00, and the other members are grey

#### Scenario: Same figure as Performance

- **WHEN** a Leader compares a player's PI for season 114 on History and on Performance, with the same filter and nobody excluded
- **THEN** both read the same

### Requirement: A player or the top three are highlighted

At Whole guild, a Player select SHALL choose the highlighted player and share `pp` with Performance, so the choice survives switching between the two. With the whole guild chosen, the three current members with the highest PI in the newest season that has figures SHALL be highlighted, each with its own colour and dash, and named at its line's end.

Below Whole guild there SHALL be no select: the caller's line is highlighted, or the page says that none of their hits match while they have no PI, and at Guild totals (unconfirmed) only the median shows, under the shell's banner.

#### Scenario: Whole guild

- **GIVEN** a Leader with no player chosen
- **WHEN** they open History
- **THEN** the top 3 of the newest season with figures are highlighted and named

#### Scenario: Member

- **WHEN** a Member with the default levels opens History
- **THEN** they see their own line and the guild median, and no select, rank or other player

### Requirement: Missed seasons are gaps

A season without a PI for a player SHALL be a gap in their line, never 0, and a point between two gaps SHALL still be visible. A season with no hit in the filter SHALL keep its place on the axis, marked "No hits match this filter". That text SHALL differ from a season the player missed, which reads "No hits". When no season matches the filter, the page SHALL show the shell's "No hits match your filters" state.

With one stored season, the chart SHALL show single points and the note "History builds up as seasons finish".

#### Scenario: A missed season

- **GIVEN** a player with a PI in seasons 112 and 114 and no hit in 113
- **WHEN** their line is drawn
- **THEN** it breaks at 113, and the table shows "—" for 113

#### Scenario: One stored season

- **GIVEN** a guild with one stored season
- **WHEN** a Leader opens History
- **THEN** the chart shows single points and "History builds up as seasons finish"

#### Scenario: A boss some seasons never had

- **GIVEN** a filter set to Legendary Magnus, which season 113 did not fight
- **WHEN** a Leader opens History
- **THEN** season 113 is on the axis with "No hits match this filter"

### Requirement: A season can be inspected

Hovering, tapping or focusing a season SHALL show a crosshair and a tooltip with the season, the highlighted player's PI, the guild median and, at Whole guild, the rank ("2nd of 24"). A tap or Enter SHALL pin it, and a tap elsewhere or Escape SHALL release it. The left and right arrow keys SHALL move between seasons. The chart SHALL have an accessible name and point to the table as its text equivalent.

#### Scenario: Hover

- **GIVEN** a Leader with A chosen, who is 2nd of 24 in season 114 with 1.17 against a median of 0.96
- **WHEN** they point at season 114
- **THEN** the tooltip reads "Season 114", 1.17, 0.96 and "2nd of 24"

#### Scenario: Keyboard

- **WHEN** a member focuses the chart and presses the left arrow
- **THEN** the crosshair moves to the season before, and its values are announced

### Requirement: A table lists the seasons newest first

Below the chart, a table SHALL list the seasons newest first for the highlighted player: the season, with a "Live" chip on the live one; the PI in its band colour; the change from the season before in the table that has a PI ("+0.04"); the hits; and, at Whole guild, the rank. The change SHALL be worked out from unrounded values and be "—" for the oldest PI. A missed season SHALL show "—" in every column. With the whole guild chosen, the table SHALL show the guild median and its change instead, and at Guild totals (unconfirmed) as well.

#### Scenario: Change over a missed season

- **GIVEN** PIs of 1.10 in 112, none in 113 and 1.17 in 114
- **WHEN** the table renders
- **THEN** 114 reads "+0.07", 113 reads "—", and 112's change reads "—"

### Requirement: History keeps the filters and turns off the season

On History the Filters control SHALL work as on the other pages, and SHALL apply to every season. Without a boss pick, each season SHALL use its own automatic pick, and the page SHALL say so. The Season select SHALL be disabled (see `guild-performance-shell`). Performance's excluded players SHALL NOT apply.

#### Scenario: Changing a filter

- **WHEN** a Leader switches Encounters to All on History
- **THEN** every season's PI is read again with that filter

### Requirement: History on mobile

On mobile the chart SHALL be 240px tall at full width, a tap SHALL pin a season's tooltip, and the table SHALL sit below. When 12 season labels do not fit, every other one SHALL be left out, always keeping the newest. Nothing SHALL scroll sideways at 390px.

#### Scenario: Phone

- **GIVEN** 12 stored seasons
- **WHEN** a Member taps season 113 at 390px
- **THEN** its tooltip stays, inside the screen, until they tap elsewhere

### Requirement: History has tour steps

The Guild Raid tour SHALL add History steps after the shell's, on desktop and mobile: the chart, the Player select and the table. The select's step SHALL be skipped below Whole guild.

#### Scenario: Member's tour

- **WHEN** a Member plays the tour on History
- **THEN** it visits the chart and the table
