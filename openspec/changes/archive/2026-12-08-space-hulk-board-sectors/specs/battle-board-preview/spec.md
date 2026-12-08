## MODIFIED Requirements

### Requirement: Enemies stand on their starting hexes

When a battle serves `enemyLineup`, its board SHALL show enemy N of the K-th lineup team on the N-th pre-placed (non-wave, non-secondary) spawn point of the K-th enemy team of its spawn set, enemy teams in ascending team order, as the enemy's portrait on that hex, and SHALL mark only the enemy hexes an enemy stands on. An enemy with no hex left, or one that flies in on its first turn (Stormboyz Strike), is not drawn on the board; the board says how many arrive later.

#### Scenario: Fall of Cadia battle 9

- **WHEN** its board is shown
- **THEN** the 3 Lascannons stand on the first 3 enemy hexes and the 9 Guardsmen on the other 9

#### Scenario: Fewer enemies than spawn points

- **WHEN** Octarius battle 45 is shown, whose spawn set has more enemy spawn points than its lineup has enemies
- **THEN** no enemy hex is marked without an enemy on it

## ADDED Requirements

### Requirement: Space Hulk boards show the hexes that open the next sector

A Space Hulk board SHALL draw its enemies on their pre-placed hexes, leave out its spare (secondary) spawn points, and draw each hex that opens the next sector's door in yellow, with a legend entry.

#### Scenario: A Death Guard Space Hulk battle

- **WHEN** its board is shown
- **THEN** its enemies stand on their hexes, no hex is marked as a wave spawn point, and the door trigger hexes are yellow
