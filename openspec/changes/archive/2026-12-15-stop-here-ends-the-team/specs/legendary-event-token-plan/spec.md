## ADDED Requirements

### Requirement: Grid Stop here on a whole battle ends the planned team

A whole-battle Stop here on battle `b` (`b ≥ 1`) from the progress grid SHALL, besides marking its not-cleared cells, set the current-run manual depth of the team of the first planned token on the battle (else the lane's team reaching it furthest with something left to clear there) to `b`, logged with source `grid`, and show the card's depth toast with Undo. Undo or Clear marks on the battle SHALL put the depth back.

#### Scenario: Grid Stop here on a won battle ends the planned team

- **GIVEN** Lysander Beta battle 11 won in sync with its objectives not cleared, and the plan's first token on it is Psykers (estimated depth 12)
- **WHEN** the player opens battle 11's row action and chooses Stop here
- **THEN** battle 11's five objective cells are marked Stop here, Psykers' depth for the run becomes 10 (manual), a toast reads "Psykers now plays up to battle 10 this run" with Undo, and no token sends Psykers to battle 11 or 12

#### Scenario: Undo puts the depth back

- **GIVEN** the grid Stop here above
- **WHEN** the player presses Undo on the toast, or Clear marks on battle 11
- **THEN** Psykers' depth for the run is back to its estimate (12) and battle 11's cells have their earlier marks

#### Scenario: Battle 1 or no team reaching it

- **GIVEN** a whole-battle Stop here on battle 1, or on a battle no team of the lane reaches
- **WHEN** the player chooses it
- **THEN** only the cells are marked and no depth changes

### Requirement: Stop here marks end the team that fell short

On a battle with Stop here marks, a team whose still-uncleared covered objectives there are all marked (at least one) SHALL plan no later battle of the lane, even when the battle is won. When several teams qualify, only the one reaching the battle that loses the most marked objective points (the earlier on a tie) is stopped, and none when a qualifying team already ends right before the battle (depth equal to its index).

#### Scenario: Objective marks stop only that team

- **GIVEN** the worked Uthar Alpha example with battle 3 won in sync, a team covering Melee and a team covering Piercing, both depth 6, and a Stop here mark on battle 3's Melee cell
- **WHEN** the plan is computed
- **THEN** the Melee team plays no battle after battle 3 and the Piercing team still plays battles 3 to 6

#### Scenario: Whole-battle mark stops the team losing the most

- **GIVEN** the worked example with battle 3 won in sync and every not-cleared cell of battle 3 marked Stop here
- **WHEN** the plan is computed
- **THEN** Melee (Ultramarines and Melee) plays no battle after battle 3, and Five (Ultramarines only) still plays battles 4 to 6

#### Scenario: The team already ends before the battle

- **GIVEN** the same marks and Melee's depth already 2
- **WHEN** the plan is computed
- **THEN** Five still plays battles 4 to 6
