## MODIFIED Requirements

### Requirement: The battle map is shown with an unavailable state

The preview SHALL show the battle's board with the shared board preview (`battle-board-preview`) for its served `mapId` and `spawnPointsSet`, with alt text naming the battle. On desktop the map SHALL sit beside the waves; on mobile it SHALL be always shown above the waves, centred, with no disclosure. When the board has no grid and no art, or no grid and its art fails to load, a "Map not available" placeholder SHALL take its place.

#### Scenario: Desktop map beside the waves

- **WHEN** at or above 768px Lysander Alpha battle 1 (map `LE1_26`) is selected
- **THEN** the `LE1_26` board is drawn with its grid and spawns beside the wave list, with alt text "Map of Alpha battle 1"

#### Scenario: Mobile map collapsed

- **WHEN** below 768px the same battle is selected
- **THEN** the `LE1_26` board is drawn centred above the waves with no Map toggle

#### Scenario: Map with no image

- **GIVEN** Fabius Bile's Beta battle 2 serves map `C4_35`, which had no curated picture
- **WHEN** it is selected
- **THEN** the `C4_35` board is drawn from the shipped art, and the waves still render
