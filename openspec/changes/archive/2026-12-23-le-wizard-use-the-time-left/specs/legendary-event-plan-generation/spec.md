## MODIFIED Requirements

### Requirement: Ceiling and verdict per step

The planner SHALL compute a roster's **ceiling** as the run forecast's ending points for the horizon run (`legendary-event-run-forecast`) when the token plan is built from the teams generated for that roster (see team generation), each token played at the depth its team has in the run the token falls in. A run in which no team can play leaves the rest of that run's tokens unplanned; planning carries on with the next run's tokens. Each offered step SHALL get a verdict:

- **Reachable now** when its points target ≤ the ceiling of the synced roster (or "enough currency now");
- **Needs upgrades** when it is not, and its points target ≤ the ceiling with every recommended upgrade;
- **Close** when even those leave it short by at most 2% of its points target;
- **Too ambitious** (labelled "Out of reach") otherwise, or when not reachable by the end of the horizon run.

Each verdict SHALL carry the points short ("3,864 points short with your roster") and a Too ambitious step SHALL name the highest step that is Reachable now or Needs upgrades. The default target is that step too, never a Close one.

#### Scenario: Unlock needs upgrades

- **GIVEN** the Unlock target of 10,000 points and a synced roster whose generated teams score only on Alpha, giving a ceiling of 6,136 points (the worked token plan)
- **AND** the recommended upgrades raise the ceiling to 10,450
- **WHEN** the verdict is computed
- **THEN** Unlock is Needs upgrades, "3,864 points short with your roster"

#### Scenario: Too ambitious names the best step

- **GIVEN** Blue star's target exceeds the ceiling with every recommended upgrade and Five stars' does not
- **WHEN** the verdicts are computed
- **THEN** Blue star is Too ambitious with "Five stars is the highest step within reach"

#### Scenario: A near miss is close

- **GIVEN** Blue star needs 18,250 points, so 2% is 365, and every upgrade brings the ceiling to 17,989
- **WHEN** the verdict is computed
- **THEN** Blue star, 261 short, is Close, and a ceiling of 17,800 (450 short) would make it Too ambitious

#### Scenario: Ceiling at an earlier horizon

- **GIVEN** the forecast ends run 2 on 9,000 points and run 3 on 15,000
- **WHEN** the horizon is run 2
- **THEN** the ceiling is 9,000

### Requirement: A step's recommendations are final once they reach it

A step's recommendations (the prefix up to the first one whose ceiling reaches the step's target) SHALL be final as soon as that recommendation is found, and at once when the step is Reachable now (it has none; the wizard then ticks the next step's, `legendary-event-plan-wizard`), while the search carries on for the other steps. This holds because the search is greedy and a recommendation, once found, never changes.

#### Scenario: The target's recommendations are final before the search ends

- **GIVEN** the Unlock target of 10,000 points, a synced ceiling of 6,136, and a search whose first three recommendations bring the ceiling to 7,400, 9,100 and 10,450
- **WHEN** the third recommendation is found and the search continues looking for more
- **THEN** Unlock's recommendations are final: those three, with gains 1,264, 1,700 and 1,350 points (7,400 − 6,136; 9,100 − 7,400; 10,450 − 9,100)
- **AND** the steps above Unlock still wait for the search to end before their verdicts settle
