## REMOVED Requirements

### Requirement: An enemy's details open from its hex

**Reason**: Any hex can now be picked, and its details show the terrain first, then the enemy.

**Migration**: See "A picked hex shows its terrain, then who stands on it".

## ADDED Requirements

### Requirement: A picked hex shows its terrain, then who stands on it

Tapping or clicking any hex of a board, in every mode that shows one (quests, Legendary Events, Library campaigns, Incursions, guild raids and Guild War's map viewer), SHALL open its details: a popover beside the board on desktop (on the hex when the board leaves no room beside it), a details sheet on a phone, titled with the hex's terrain. The details SHALL show, in this order, the game's glyph for the terrain, the hex's height against the board's ground (the elevation most hexes units can enter share, the lower on a tie) and its role (your deployment hex, enemy deployment hex or, in Guild War, enemy slot N, second enemy faction, wave spawn point, boss start, door trigger), what the terrain does in the game's words or that no unit can enter it, High Ground when the hex is above the ground, and then, when a unit stands on the hex, that unit's details (an enemy's the same details the battle's enemy list opens). Plain Normal Terrain's description SHALL be left out when a unit stands on the hex. On desktop focus SHALL stay on the hex, so the arrow keys move the pick and its details.

#### Scenario: Tap an enemy

- **WHEN** the player taps the Cadian Guardsman's raised hex on Octarius battle 69
- **THEN** a popover titled "Normal Terrain" says "2 levels above the ground · Enemy deployment hex" and High Ground, then shows the Guardsman's details

#### Scenario: Tap an empty hex on a phone

- **GIVEN** a 400px viewport
- **WHEN** the player taps a Razor Wire hex on Octarius battle 69
- **THEN** a sheet titled "Razor Wire" shows its glyph, "1 level below the ground" and what Razor Wire does

#### Scenario: A board built at level 1

- **GIVEN** a board whose enterable hexes mostly lie at elevation 1
- **THEN** a hex at elevation 1 reads "Ground level" and one at 3 reads "2 levels above the ground"
