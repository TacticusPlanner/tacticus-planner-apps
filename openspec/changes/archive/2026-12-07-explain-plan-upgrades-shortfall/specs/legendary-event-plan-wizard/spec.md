## ADDED Requirements

### Requirement: The Upgrades step says why the list stops short

Once the search is over and every recommendation together still leaves the points target out of reach, the Upgrades step SHALL say why below the verdict: the 12-upgrade cap; else how many more units' steps would be ready too late for the horizon run, then how many can't be estimated (each unit counted once); else that no other upgrade adds points by the end of that run. It SHALL say nothing while the search runs or once the target is within reach.

#### Scenario: Later upgrades would be ready too late

- **GIVEN** Mythic is chosen, two recommendations bring the ceiling to 9,000 of 12,600, and every other candidate unit's steps would be ready only after run 3 starts for 5 units
- **WHEN** the search ends
- **THEN** the Upgrades step reads "With these upgrades: 3,600 points short" and "The list stops here: 5 more units' upgrades wouldn't be ready in time for run 3. Ready dates add up, because the goals are farmed one after another."

#### Scenario: Nothing else adds points

- **GIVEN** the target is short with every recommendation and every remaining candidate is ready in time but adds no points
- **WHEN** the search ends
- **THEN** the Upgrades step reads "No other upgrade adds points by the end of run 3."

#### Scenario: Cap reached

- **GIVEN** the target is short with all 12 recommendations
- **WHEN** the search ends
- **THEN** the Upgrades step reads "The list stops at 12 upgrades, the most one plan recommends."

#### Scenario: Target within reach

- **GIVEN** the ceiling with the recommendations reaches the target
- **WHEN** the search ends
- **THEN** the Upgrades step gives no reason for stopping
