## MODIFIED Requirements

### Requirement: The Teams tab shows an Event board of the shown lanes

The Teams tab SHALL show, after the lane selection, an Event board headed **Teams**, with a **Leaderboards** button at the right of the heading that selects the Leaderboards tab, laid out like V1's Teams tab: one column per shown lane in lane order, laid out by the board's own width rather than the screen's: lanes share a row only when each has room for its five objective columns of at least 8rem (about 41rem each: two a row from 84rem of board width, three from 127rem), and stack below that, so no objective column is clipped and every tile keeps room for its name (a 1440px screen with the sidebar shows one lane a row). Each column SHALL show its name, then its allowed-units rule as the shared allowed factions chip (the factions of the units the lane allows, the rule as its note; the rule as text when the lane allows no known unit) and its battle count on one title row, then its overview figures (see "Lane overview section"), a unit table, then the lane's Teams section with its team cards, Create team and Suggest teams (see `legendary-event-teams`), so a lane's teams are edited in place. The unit table SHALL have one column per objective in objective order, headed in two short lines: its icon and points, then "cleared/battles" from synced progress (omitted while progress is unavailable) and its label, cut with an ellipsis, listing every unit the lane allows that satisfies it: owned units first by power, strongest first, then units the player does not own, marked "Locked"; a dashed line SHALL follow the fifth unit. Pressing objective headings SHALL select them: the selected objectives merge into one leading column listing the units that satisfy all of them, until the selection is cleared. Pressing a unit SHALL do what pressing its column does: in an unselected column it selects that column's objective; in the selected (merged) column it clears the selection. While any objective is selected a toolbar above the table SHALL show a **Team for N objectives** button, which opens the page's team editor on a new team with the selected objectives and no members, and an icon button that clears the selection. Every unit SHALL show as a unit chip (see the unit chip requirement), in the unit table and on the team cards alike; no chip SHALL show stars, which appear only in the unit details. Once teams have loaded, an objective no saved team covers SHALL be marked "No team" (a dashed heading edge and a red dot by its points, "No team" for assistive technology) only when one of the lane's Suggest teams proposals (the ones Suggest teams offers with its default options, see `legendary-event-team-suggestions`) covers it; an objective no proposal covers SHALL show no mark, as no team the roster can build would cover it. Each column SHALL list its best seven units (the dashed team line still under the fifth) by default, on every screen size; a button at the end of the list shows all or the best seven again (see "Event board unit lists show the best seven or all"). On a phone (below 768px) the unit table SHALL NOT scroll vertically inside the page. The unit table scrolls in both directions inside its box; its heading row SHALL stay at the top and span every column, moving sideways with the columns when they are wider than the box.

The Teams tab SHALL NOT show a leaderboard; the Eligibility leaderboard is on the Leaderboards tab.

#### Scenario: Board shows the shown lanes

- **GIVEN** Alpha and Beta each have one saved team and all three lanes are shown
- **WHEN** the user opens the Teams tab
- **THEN** the board is headed Teams with a Leaderboards button, and shows three lane columns with their figures and objectives, one team card in Alpha and in Beta, Gamma's empty state, and no leaderboard; the Leaderboards button opens the Leaderboards tab with the cross-lane leaderboard

#### Scenario: Uncovered objective

- **GIVEN** no saved Alpha team covers Alpha's second objective, and one of Alpha's Suggest teams proposals covers it
- **WHEN** the Event board renders
- **THEN** that objective's heading has a dashed edge and a red dot, and reads "No team" to assistive technology

#### Scenario: Uncovered objective no proposal covers

- **GIVEN** no saved Alpha team covers Alpha's fifth objective and no Suggest teams proposal covers it either
- **WHEN** the Event board renders
- **THEN** that objective's heading shows no "No team" mark

#### Scenario: A unit picks its column

- **GIVEN** no objective is selected in Alpha
- **WHEN** the user presses the first unit in Alpha's first column
- **THEN** Alpha's first objective is selected, no team editor opens, and Team for 1 objective appears; pressing it opens the team editor with that objective and no members

#### Scenario: Objective selection

- **GIVEN** the user presses Alpha's first and second objective headings
- **WHEN** the table renders
- **THEN** its first column lists only the units satisfying both, and Clear selection restores one column per objective

#### Scenario: One lane shown

- **GIVEN** the user switches Alpha and Gamma off
- **WHEN** the Teams tab renders, now or after a reload
- **THEN** only Beta's column shows, the Leaderboards tab shows Beta's own leaderboard, and Beta's switch cannot be turned off

#### Scenario: Lane rule as allowed factions

- **GIVEN** Lysander's Beta lane allows every unit except Chaos
- **WHEN** the Event board renders
- **THEN** Beta's title shows its name and the allowed factions chip listing the factions of its allowed units, with "No Chaos" as the chip's note

#### Scenario: Stars only in the details

- **GIVEN** the user owns `templHelbrecht` at Legendary with 4 red stars, and a saved Alpha team includes him
- **WHEN** the Event board renders
- **THEN** neither his chip on the team card nor his chip in Alpha's unit table shows stars, and his details show four red stars

### Requirement: Lane overview section

Each Event board lane column SHALL show on its title row the lane's name, its allowed factions chip and its battle count ("18 battles") as an underlined link that opens the battle info dialog (see `legendary-event-battle-preview`), and under it the roster potential line (`legendary-event-roster-potential`). The column SHALL NOT show the lane's kill points per battle: each battle's details show them (see `legendary-event-battle-preview`). The lane's objectives with their scores are the column's unit-table headings. The Teams tab SHALL NOT repeat the "how points work" disclosure (feedback Dec 10): the run tab's Synced progress section keeps it. Each battle's points SHALL remain available through the roster potential map's column label and tooltip.

#### Scenario: Lane column figures

- **WHEN** Lysander's Event board renders
- **THEN** the Alpha column's title row shows "Alpha", its allowed factions chip and "18 battles" as a link, then "Roster potential: up to battle D", no kill points line, and five objective headings (Eviscerate 75, Suppressive Fire 95, Flying 80, Min 5 hits 85, No Resilient 40), and no "how points work" disclosure shows on the Teams tab
- **WHEN** the user presses "18 battles"
- **THEN** the battle info dialog opens at Alpha's first battle that isn't fully cleared

## ADDED Requirements

### Requirement: Event board unit lists show the best seven or all

Each Event board lane SHALL list its columns' best seven units by default, with one button at the end of the list, under the table: **Show all** (offered only when a column has more than seven units), which reads **Show best 7** once all show. A lane SHALL never collapse to its objective headings (feedback Dec 10), and the lane SHALL NOT show a Units control above the table. Under the listed units one more row SHALL show, per column, **+N**: the units the column leaves hidden past the seventh (the row is left out when nothing is hidden, and once all show). Pressing a +N shows all of the lane's units.

#### Scenario: Show all and back

- **GIVEN** Alpha's first column lists 12 units and its second 5
- **WHEN** the table renders
- **THEN** each column lists at most seven, the last row reads "+5" under the first column and nothing under the second, and Show all is offered; pressing it lists every unit, the +N row goes away and the button reads Show best 7

#### Scenario: No collapse

- **WHEN** any lane renders
- **THEN** no Collapse or Expand button shows, and every lane lists units under its objective headings

## REMOVED Requirements

### Requirement: Event board unit lists collapse

**Reason**: Severyn (Dec 10): the board shows the best seven or all; collapsing a lane to its headings is dropped, with its remembered preference.

**Migration**: See "Event board unit lists show the best seven or all". The stored `legendaryEvents.eventBoardCollapsedLanes` preference is no longer read.
