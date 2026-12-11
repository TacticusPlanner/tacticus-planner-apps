## MODIFIED Requirements

### Requirement: Cross-lane eligibility leaderboard on Teams

The Teams tab SHALL render, under the Event board when two or three lanes are shown, a cross-lane Eligibility leaderboard over the page's shown lanes (the page's one lane control picks them; the leaderboard has no lane picker of its own) and one row per character allowed on at least one of its lanes, showing portrait, name, trait markers and the row's actions menu right after the name, a **Progression** column (the owned unit's rarity icon, star icon and star count, as the collection's roster view shows it), a **Rank** column (the rank icon on a background in the rank's colour, as on team tiles), and one cell per lane (Alpha, Beta, Gamma) carrying the lane's objective icons as met / muted indicators in the lane's objective order (the row of icons shows at a glance which restrictions the unit fits), each with a tooltip and accessible text naming the objective and whether the unit meets it, above the lane's points figure following the Points choice; a lane that does not allow the unit shows "—" and no indicators. The table head is one grouped row plus one subheader row: Unit, Progression and Rank span both rows, the points figure's name spans the lane columns, and the lanes sit in the subheader row. Rows are ordered by the sum of the lanes' figures descending, then name; pressing the Progression, Rank or a lane heading SHALL sort by it descending, again ascending, and a third time return to that order, with ties and locked units (no value) kept in that order, last; a sort on a lane that is then hidden returns to the default order. The row's accessible text names each lane's figure. Filters and toggles are the shared ones; like the collection page, they sit in a panel behind a **Filters** button that counts the active filters (selected objectives, Units other than All, Goals Preview) and opens at first when any is active.

#### Scenario: Cross-lane row

- **GIVEN** Dante has 2,736 remaining on Alpha, 1,200 on Beta and is not allowed on Gamma
- **WHEN** the Teams tab renders with every lane shown
- **THEN** his row shows 2,736, 1,200 and "—" under Alpha, Beta, Gamma, and he sorts by 3,936

#### Scenario: Cross-lane objective indicators

- **GIVEN** Dante satisfies Flying and No Resilient on Alpha, Flying on Beta, and is not allowed on Gamma
- **WHEN** the Teams tab renders with every lane shown
- **THEN** his Alpha cell shows Flying and No Resilient at full strength and Alpha's other objectives muted, his Beta cell shows Flying at full strength and Beta's others muted, and his Gamma cell shows "—" with no indicators

#### Scenario: Desktop cross-lane leaderboard

- **WHEN** the Teams tab renders with every lane shown at or above 768px
- **THEN** it is a table with unit, progression, rank, Alpha, Beta, Gamma columns under a two-row head, each lane cell stacking the objective indicators over the figure, and the fourth and fifth indicators never clip at 1440px

#### Scenario: Lanes follow the page's lane control

- **GIVEN** the user switches Beta off on the Teams tab
- **WHEN** the cross-lane leaderboard renders
- **THEN** it shows Alpha and Gamma cells only, with no lane picker of its own

#### Scenario: Mobile cross-lane leaderboard

- **WHEN** the Teams tab renders with every lane shown below 768px
- **THEN** each unit is a row card with one line per lane beneath the name: the lane label, its indicators and its figure
