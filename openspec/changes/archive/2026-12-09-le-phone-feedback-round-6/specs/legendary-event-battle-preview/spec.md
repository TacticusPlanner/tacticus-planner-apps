## MODIFIED Requirements

### Requirement: The battle header shows power and enemy count

The preview SHALL open with the battle number, its served `power` as the enemy power, the total enemy count (the sum of `count` over every enemy of every wave), and the lane's kill points per battle ("32 kill points per battle"; omitted when unknown). Numbers SHALL be formatted for the UI language.

#### Scenario: Lysander Alpha battle 1

- **GIVEN** Lysander Alpha battle 1 has power 994 and six waves whose enemy counts are 7; 3 + 1; 3 + 2; 6; 4; 4 + 2
- **WHEN** it is selected
- **THEN** the header shows "Battle 1", enemy power "994", "32 enemies" (7 + 4 + 5 + 6 + 4 + 6 = 32) and "32 kill points per battle"

#### Scenario: Large power is formatted

- **WHEN** Lysander Alpha battle 18 (power 19836420) is selected with the UI in English
- **THEN** the enemy power reads "19,836,420"
