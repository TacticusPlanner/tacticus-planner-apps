## ADDED Requirements

### Requirement: Plan anyway is offered for a target out of reach

Once the search is over and every recommendation together still leaves the chosen points target out of reach, the Upgrades step SHALL offer Plan anyway. Choosing another target or run, or "Show only upgrades ready in time", SHALL turn it off.

#### Scenario: Offered for a target out of reach

- **GIVEN** Mythic is chosen and every recommendation leaves it 3,600 points short
- **WHEN** the search ends
- **THEN** the Upgrades step offers "Plan anyway" below the reason the list stops

#### Scenario: Not offered within reach

- **GIVEN** the recommendations reach the chosen target
- **WHEN** the search ends
- **THEN** the Upgrades step does not offer Plan anyway

#### Scenario: Back to upgrades ready in time

- **GIVEN** Plan anyway is on
- **WHEN** the player picks "Show only upgrades ready in time" or chooses another target
- **THEN** the step lists the upgrades ready before the run they help again

### Requirement: Plan anyway counts every upgrade as done

While Plan anyway is on, the Upgrades step SHALL list upgrades found for the chosen target without dropping any for being ready too late, counting every chosen upgrade as done for every run, until the target, the 12-upgrade cap, or no other upgrade adds points. Ready dates SHALL still queue one after another. Teams, the token plan and Create SHALL keep counting each upgrade only from the run it is ready for.

#### Scenario: Planning anyway

- **GIVEN** Plan anyway is offered for Mythic
- **WHEN** the player turns it on
- **THEN** the step lists upgrades that reach Mythic once all done, with ready dates that add up in list order

#### Scenario: Teams stay on what is ready in time

- **GIVEN** Plan anyway is on and a ticked upgrade is ready only after run 3 starts
- **WHEN** the player moves to the Teams step
- **THEN** the teams use that unit as it is before the upgrade

### Requirement: Plan anyway says what it counts and when it is ready

While Plan anyway is on, the Upgrades step SHALL say that points count every ticked upgrade as done, group upgrades ready only after the last plan run starts under "Ready after run N starts", read the verdict as "Once these upgrades are done: …", and say when the ticked upgrades are all ready and after how many farming days.

#### Scenario: Upgrades ready after the last run

- **GIVEN** Plan anyway is on, run 3 is the last plan run, and two ticked upgrades are ready after it starts
- **WHEN** the step shows the list
- **THEN** they are under "Ready after run 3 starts", the verdict reads "Once these upgrades are done: reachable · N points spare", and a line says "The ticked upgrades are all ready about <date>, after D days of farming."
