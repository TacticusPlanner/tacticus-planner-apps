## ADDED Requirements

### Requirement: The page shows the points of a Guild Raid battle

Until the event ends, the page SHALL list the event points one Guild Raid battle pays, by the damage dealt in it and the
boss's rarity, with the damage each amount needs at the player's Power Level. It SHALL name that Power Level. The list
SHALL be left out while the Power Level isn't synced or the points or the damage limits aren't served.

#### Scenario: Power Level 63, an Epic boss

- **WHEN** a player at Power Level 63 opens a running event
- **THEN** the Epic column shows 3 points from 0 damage, 10 from 1, 18 from 52,000, 28 from 173,333, 38 from 346,667 and 50
  from 520,000

#### Scenario: Past event

- **WHEN** the event has ended
- **THEN** the page doesn't show the points per Guild Raid battle
