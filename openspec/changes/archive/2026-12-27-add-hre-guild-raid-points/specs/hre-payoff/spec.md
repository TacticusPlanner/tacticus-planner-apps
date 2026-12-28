## ADDED Requirements

### Requirement: The page shows the points of a Guild Raid battle

Until the event ends, the page SHALL list the event points one Guild Raid battle pays on a boss of the picked rarity, one
row per damage range at the player's Power Level. It SHALL start on the rarity of the guild's current boss and say so, or on
Legendary while that boss isn't known. It SHALL name that Power Level. The list SHALL be left out while the Power Level
isn't synced or the points or the damage limits aren't served.

#### Scenario: The guild is on an Epic boss

- **GIVEN** a running Guild Raid season in which the player's guild fights an Epic boss
- **WHEN** the player opens the page
- **THEN** the Epic boss rarity is picked and marked as the guild's current boss

#### Scenario: Power Level 63, an Epic boss

- **WHEN** a player at Power Level 63 opens a running event and picks the Epic boss rarity
- **THEN** the list shows 3 points for no damage, 10 for 1 to 51,999, 18 for 52,000 to 173,332, 28 for 173,333 to 346,666,
  38 for 346,667 to 519,999 and 50 for 520,000 or more

#### Scenario: Past event

- **WHEN** the event has ended
- **THEN** the page doesn't show the points per Guild Raid battle
