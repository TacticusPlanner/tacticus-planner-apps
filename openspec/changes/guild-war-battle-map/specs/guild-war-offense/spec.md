## ADDED Requirements

### Requirement: The map viewer explains each hex

The large map viewer SHALL number the enemy's slots 1 to 5 on the board, in the order the game fills the defender's spawn points (only as many as the attacker has). Each hex of the board SHALL be pickable, by tapping it or by focusing the board and moving with the arrow keys (up towards the enemy's side), and the picked hex SHALL be outlined. Under the board the viewer SHALL show the picked hex's details: its terrain named as the game names it, its column and row, its height against the ground, whose deployment hex it is (the player's, or the enemy slot's number), the game's description of the terrain, and for a raised hex the game's High Ground rule. A hex units can't enter (water, obstacles, a blocked hex) SHALL say so instead of a terrain description. With no hex picked, the viewer SHALL invite the player to tap one. Moving to another board SHALL clear the pick. A board without a grid keeps the plain picture with none of this.

Assumptions:

- Elevation 2 is the ground; the game gives +50% Damage to a unit attacking from higher elevation (`Tips/tip_Elevation`).
- Units can't enter Water, Block, HulkWall or HulkDoor tiles (the battle configuration's blocked walkable type), nor a tile the board marks unplayable.

#### Scenario: A raised Razor Wire hex

- **GIVEN** the viewer shows a board whose hex at column 4, row 5 is Razor Wire one level above the ground
- **WHEN** the player taps that hex
- **THEN** the details read "Razor Wire", "Column 4, row 5 · 1 level above the ground", the game's Razor Wire description and the High Ground rule

#### Scenario: Keyboard

- **GIVEN** the player picked enemy slot 1's hex
- **WHEN** they press the down arrow
- **THEN** the hex one row nearer the attacker's side is picked and focused

### Requirement: The map viewer shows the noted enemies on their slots

When the attack's enemy details list enemy characters, the large map viewer SHALL show each one's portrait on an enemy slot, the first listed on slot 1 and so on, ringed in the enemy's colour with the slot number as a badge, and SHALL say that the enemies stand in the order they were listed. A character past the last slot SHALL be left off. Nothing about the placement is saved.

#### Scenario: Two noted enemies

- **GIVEN** the enemy details list Calgar then Dante
- **WHEN** the player opens a map in the large viewer
- **THEN** Calgar stands on enemy slot 1 and Dante on enemy slot 2
