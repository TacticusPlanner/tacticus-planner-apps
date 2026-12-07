## ADDED Requirements

### Requirement: Event board unit lists collapse

Each Event board lane SHALL let the player collapse its unit table to the objective headings ("minimize all the characters listed in an LRE track", December 2026 survey): under the table a **Hide units** button hides the lane's units (and its Show all control), and reads **Show units** while the lane is collapsed. The objective headings (with their points, cleared counts and No team marks), the lane's figures and its Teams section stay. The Event board header SHALL carry, beside Rank shading, one button that reads **Collapse unit lists** and collapses every lane, or **Expand unit lists** when every shown lane is collapsed and expands every lane. The collapsed lanes SHALL be remembered per browser (`legendaryEvents.eventBoardCollapsedLanes`), so they stay collapsed after a reload, on a lane shown later and on every event. Picking an objective heading in a collapsed lane SHALL expand that lane, so the units that fit the selection show.

#### Scenario: Collapse one lane

- **GIVEN** the Teams tab of Lysander with all three lanes shown
- **WHEN** the user presses Hide units under Alpha's unit table
- **THEN** Alpha lists no units but keeps its objective headings and team cards, its button reads Show units, and Beta and Gamma still list their units

#### Scenario: Collapse every lane and reload

- **GIVEN** the Teams tab with every lane expanded
- **WHEN** the user presses Collapse unit lists and reloads the page
- **THEN** no lane lists units and the header button reads Expand unit lists; pressing it lists every lane's units again

#### Scenario: Picking an objective opens a collapsed lane

- **GIVEN** Alpha collapsed
- **WHEN** the user picks one of Alpha's objective headings
- **THEN** Alpha expands and lists the units that fit the picked objective
