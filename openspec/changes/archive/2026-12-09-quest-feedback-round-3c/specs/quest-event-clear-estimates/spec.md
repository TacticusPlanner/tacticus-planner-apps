## MODIFIED Requirements

### Requirement: The estimate with objectives is always shown

For each battle with a known B, the planner SHALL take the team of `quest-event-teams` and its total capped power E, and compute, with `powerRatio` r:

- **clears** when E ≥ r × B;
- the **margin** = E ÷ (r × B) − 1, as a whole percent;
- **marginal** when it clears with a margin under 15%;
- **easy** when it clears with a margin of 100% or more;
- the **points if cleared** = the battle's maximum minus the scores of its unreachable objectives.

The battle row SHALL show a verdict pill ("Clears easily", "Clears", "Close", or "Doesn't clear") with accessible text. The battle detail SHALL show the estimate as one line in the team's footer: a power icon with "E / r × B" (accessible text naming both), the same verdict pill, and the points when it clears, followed by an "i" that opens the details: the full sentence with E, r × B and the margin (left out when easy, since a bigger percent says nothing more), the second estimate, the shortfall and cap gains, and a note that the estimate is rough.

Assumptions:

- A clear is assumed at 3 medals and 100 Lightning Victory points, with every reachable objective met, including `NoDamageTakenByAnyHero`.
- r is 1.0 until calibrated, and estimates are labelled "uncalibrated".

#### Scenario: Comfortable clear

- **GIVEN** r 1.0, B 50,000 and E 60,000 on a battle worth 500 with no unreachable objective
- **THEN** the line reads "60,000 / 50,000", "Clears" and 500 points, the details give a 20% margin, and no second estimate shows

#### Scenario: Easy clear

- **GIVEN** B 50,000 and E 120,000
- **THEN** it reads "Clears easily" with no margin percent

#### Scenario: Marginal clear

- **GIVEN** B 50,000 and E 54,000
- **THEN** it clears with an 8% margin, is marked "Close", and the second estimate shows

### Requirement: The estimate without objectives shows only when needed

When the first estimate does not clear or is marginal, the planner SHALL build a second team with the same selector under the hard rules only (allowed factions, cap, featured hero), ignoring every objective filter, and show it only when its members differ from the first team. The team footer SHALL show it as a second line, "Without objectives:" with its verdict pill and its points: 300 + 100 + the scores of the objectives that team happens to meet (as badged in `quest-event-teams`) + the `NoDamageTakenByAnyHero` scores. The details SHALL give its margin and name each objective it gives up and the units that break it ("needs Ahriman, excluded by No Psyker units"). When the first estimate clears comfortably, the second SHALL NOT be computed or shown.

#### Scenario: Trade-off

- **GIVEN** a 500-point battle with `NotTrait` Psyker where the first team does not clear, and the second team with Ahriman clears
- **THEN** the footer shows "Without objectives: Clears · 400", and the details show "clears for 400 instead of 500 · needs Ahriman, excluded by No Psyker units"

#### Scenario: Same team

- **GIVEN** the hard-rules team is the same as the objective team
- **THEN** no second estimate shows

### Requirement: When neither clears, the shortfall and the cap gap are shown

When neither estimate clears, the details SHALL show the shortfall of the better one, 1 − E ÷ (r × B), as a whole percent, and list that team's members below the tier cap with the capped power they would gain at the cap, largest gain first, up to 3.

#### Scenario: Shortfall

- **GIVEN** the better E is 40,000 and r × B is 50,000
- **THEN** the details show "20% short" and up to 3 members below the cap with their gains
