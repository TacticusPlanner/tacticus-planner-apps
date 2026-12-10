# battle-board-preview Specification

## Purpose

Draw every battle's board the same way, from its art and its `battle-boards` grid with the battle's spawn set, in each view that shows a battle.

## Requirements

### Requirement: A battle's board is drawn with its grid and spawns

The board preview SHALL take a battle's `boardId` and `spawnPointsSet` and draw the board's art cropped to its grid with the shared battle board: a faint hex grid, the hexes of team 0 (the player) outlined as the player's deployment, the hexes of every other team outlined as the enemy's, and blocked hexes shaded. The grid SHALL come from the `battle-boards` record of `boardId` and its `spawnPointSets[spawnPointsSet]`. The alt text SHALL name the battle.

#### Scenario: A Legendary Event battle

- **GIVEN** Lysander Alpha battle 1 on `LE1_26` with `spawnPointsSet` 0
- **WHEN** its preview shows
- **THEN** the `LE1_26` art is drawn cropped to its grid with the set-0 player spawns in blue and enemy spawns in red

### Requirement: Missing art or grid degrades without a broken image

With a grid and no art, or art that fails to load, the preview SHALL draw the grid on a plain background. With art and no grid (the `battle-boards` dataset is not served, still loading, or has no record for the board) it SHALL show the plain art. With neither, or when the plain art fails to load, it SHALL show the "Map not available" placeholder. It SHALL never request a picture for a board outside the shipped id list.

#### Scenario: Dataset not served yet

- **GIVEN** an API that does not serve `battle-boards`
- **WHEN** a battle on `C1_15` is shown
- **THEN** the plain `C1_15` art shows, with no grid

#### Scenario: Incursion board with no art

- **GIVEN** an Incursion battle whose board has no shipped art and no `battle-boards` record
- **WHEN** its node card shows
- **THEN** the "Map not available" placeholder shows and no image request is made

### Requirement: Every battle view shows the board preview

The board preview SHALL be shown in the Legendary Event battle preview, the quest event battle detail, the Incursion node card, the campaign battle dialog (opened from Library campaigns, Today, Home, HSE and HRE) and the raid encounter detail reached from a season board. In the LE preview, quest detail and campaign battle dialog it SHALL sit beside the battle's enemies on desktop; on mobile it SHALL be in a disclosure, collapsed by default, whose open state is kept while the surface stays open. The Incursion node card SHALL show it inline in the card. The raid encounter detail SHALL show it in a "Battle board" section above the field enemies (in the collapsed disclosure on mobile), and only with an encounter context, since a boss alone is fought on several boards. Guild War's map picker SHALL show the same art.

#### Scenario: Campaign battle dialog on desktop

- **WHEN** at or above 768px a Library campaign battle opens in the campaign battle dialog
- **THEN** its board is drawn beside the enemy list

#### Scenario: Campaign battle dialog on mobile

- **WHEN** below 768px the same battle opens
- **THEN** a collapsed "Map" disclosure shows; opening it draws the board

#### Scenario: Raid encounter

- **GIVEN** a prime opened from a season board set, whose encounter is on `GB_support_01`
- **WHEN** its detail shows
- **THEN** the `GB_support_01` board is drawn with that encounter's spawn set

### Requirement: 11x12 boards line up with their art

Boards whose visual board is 11 x 12 SHALL be drawn with a grid that lines up with their art, as 13 x 14 and 13 x 15 boards are. A visual size with no art fit SHALL show the plain art with no grid.

#### Scenario: A PvP-style campaign board

- **GIVEN** a campaign battle on an 11 x 12 board
- **WHEN** its board is drawn
- **THEN** each deployment hex outline sits on the matching hex of the art

### Requirement: Wave spawn points are drawn in yellow

A board SHALL draw a spawn served with `wave` true in yellow, with the same outline width and fill strength as the player's deployment hexes, and SHALL name it "Wave spawn point" in the legend and in the hex's label.

#### Scenario: A Legendary Event battle

- **WHEN** a Legendary Event battle's board is shown
- **THEN** its two wave spawn points are yellow and no red enemy hex is drawn

### Requirement: Enemies stand on their starting hexes

When a battle serves `enemyLineup`, its board SHALL show enemy N of the K-th lineup team on the N-th pre-placed (non-wave, non-secondary) spawn point of the K-th enemy team of its spawn set, enemy teams in ascending team order, as the enemy's portrait on that hex, and SHALL mark only the enemy hexes an enemy stands on. An enemy with no hex left, or one that flies in on its first turn (Stormboyz Strike), is not drawn on the board; the board says how many arrive later.

#### Scenario: Fall of Cadia battle 9

- **WHEN** its board is shown
- **THEN** the 3 Lascannons stand on the first 3 enemy hexes and the 9 Guardsmen on the other 9

#### Scenario: Fewer enemies than spawn points

- **WHEN** Octarius battle 45 is shown, whose spawn set has more enemy spawn points than its lineup has enemies
- **THEN** no enemy hex is marked without an enemy on it

### Requirement: A second enemy faction is drawn in purple

The second enemy team of a battle's spawn set SHALL be drawn in purple, both its hexes and its legend entry, so two factions that also fight each other are told apart.

#### Scenario: Octarius battle 45

- **WHEN** its board is shown
- **THEN** the Black Templars stand on red hexes and the Tyranids on purple hexes

### Requirement: Boss platforms show where a boss starts

A Guild Raid boss encounter's board SHALL mark each initial boss platform's hexes as "Boss start" and draw the boss's portrait over each platform, sized to it, saying the boss starts on one of them when there are several. When a battle's lineup is led by a boss NPC and its board has an initial boss platform, the boss SHALL stand on that platform and the rest of its team on the other spawn points in order.

#### Scenario: A Tervigon encounter

- **WHEN** the board of a Tervigon encounter on `GB_01` is shown
- **THEN** both 3-hex platforms are marked and the Tervigon's portrait stands over each

#### Scenario: A Campaign Event final battle

- **WHEN** the board of the Leviathan Campaign Event's final battle is shown
- **THEN** the Hive Tyrant stands over its 3-hex platform and the Tyrant Guard and Termagants on the enemy hexes

### Requirement: Space Hulk boards show the hexes that open the next sector

A Space Hulk board SHALL draw its enemies on their pre-placed hexes, leave out its spare (secondary) spawn points, and draw each hex that opens the next sector's door in yellow, with a legend entry.

#### Scenario: A Death Guard Space Hulk battle

- **WHEN** its board is shown
- **THEN** its enemies stand on their hexes, no hex is marked as a wave spawn point, and the door trigger hexes are yellow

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
