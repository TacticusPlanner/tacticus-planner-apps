## MODIFIED Requirements

### Requirement: The estimate with objectives is always shown

For each battle with a known B, the planner SHALL take the team of `quest-event-teams` and its total capped power E, and compute, with `powerRatio` r:

- **clears** when E ≥ r × B;
- the **margin** = E ÷ (r × B) − 1, as a whole percent;
- **marginal** when it clears with a margin under 15%;
- **easy** when it clears with a margin of 100% or more;
- the **points if cleared** = the battle's maximum minus the scores of its unreachable objectives.

The battle row SHALL show a verdict ("Clears easily", "Clears", "Close", or "Doesn't clear") with accessible text, and the detail SHALL show E, r × B, the margin (left out when easy, since a bigger percent says nothing more) and the points.

Assumptions:

- A clear is assumed at 3 medals and 100 Lightning Victory points, with every reachable objective met, including `NoDamageTakenByAnyHero`.
- r is 1.0 until calibrated, and estimates are labelled "uncalibrated".

#### Scenario: Comfortable clear

- **GIVEN** r 1.0, B 50,000 and E 60,000 on a battle worth 500 with no unreachable objective
- **THEN** it clears with a 20% margin for 500 points, and no second estimate shows

#### Scenario: Easy clear

- **GIVEN** B 50,000 and E 120,000
- **THEN** it reads "Clears easily" with no margin percent

#### Scenario: Marginal clear

- **GIVEN** B 50,000 and E 54,000
- **THEN** it clears with an 8% margin, is marked "Close", and the second estimate shows

### Requirement: The projection combines entered scores and estimates

For each battle, the **estimated entry** SHALL be a full clear (3 medals, full Lightning Victory) with the objectives of the first estimate when it clears, else of the second estimate when it clears, else none. While the quest is running, the **projected entry** SHALL be the better, by points, of the entered score (when it has at least 1 medal) and the estimated entry; in the claim window an entered score with a medal SHALL be final. A battle with neither SHALL project 0. **Projected medals** SHALL be the projected entry's medals, or 0. The summary SHALL add "Projected if you replay: {total} / {max} · {crates} of 17 crates", and the rewards card SHALL add projected shards (the featured-hero shards of the projected medals, per the rewards rule: 1 per battle with a projected medal, plus 2 per projected medal with the bundle), both labelled "estimate" and "uncalibrated" while r is the default. Estimates and the projection SHALL be recalculated live and never written to storage or the API.

#### Scenario: Mixed

- **GIVEN** battles 1 to 10 entered for 4,600 points and 28 medals, each above its estimate, battles 11 to 15 clearing with objectives for 2,500, battle 16 clearing only without objectives for 400, and battle 17 not clearing
- **THEN** the projection is 7,500 points with 28 + 18 = 46 medals, and 16 projected shards without the bundle (16 battles with a medal)

#### Scenario: Partial entry while running

- **GIVEN** battle 4 entered at 2 medals for 200 points and estimated to clear for 600
- **THEN** battle 4 projects 600 while the quest is running, and 200 in the claim window
