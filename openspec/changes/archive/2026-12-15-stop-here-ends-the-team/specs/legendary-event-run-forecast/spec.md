## ADDED Requirements

### Requirement: Close the gap never retries a team a Stop here ended

Close the gap SHALL NOT offer a team the battle right after its depth when a Stop here ended it before that battle this run (the Next token card's Stop here or Try another team, or a grid whole-battle Stop here) and its stored depth is still the one that action set, whether or not any cell was marked. The device remembers these depths per event, run, lane and battle. A depth lowered by hand still gets its push.

#### Scenario: Card Stop here with another team reaching the battle

- **GIVEN** Melee stopped on Alpha battle 3 from the Next token card while another Alpha team reaches battle 3, so no cell was marked and Melee's depth is 2 below its estimate of 5
- **WHEN** the run is short of its next step and Close the gap lists its pushes
- **THEN** no push offers Melee "one more battle" on Alpha battle 3

#### Scenario: Depth lowered by hand

- **GIVEN** Melee's depth lowered to 2 with the team card's stepper, below its estimate of 5
- **WHEN** Close the gap lists its pushes
- **THEN** it still offers "Melee · one more battle" on Alpha battle 3
