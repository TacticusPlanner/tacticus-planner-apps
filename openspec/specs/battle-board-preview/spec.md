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
