## ADDED Requirements

### Requirement: Map-pool board pictures show their battle grid

Wherever a map-pool board's picture shows (the map picker's tiles and the large viewer), it SHALL be cropped to the board's battle grid, with half a hex of margin, and SHALL mark the grid lightly over the art, so the art stays readable: the large viewer SHALL draw every hex as a faint outline, and both SHALL outline the attacker's deployment hexes of the map's spawn set in blue and, in red, the defender's spawn points the game fills (the first ones, as many as the attacker has), and shade the blocked hexes. A picker tile SHALL be squared around the whole grid. The hexes SHALL sit where the game draws them on the art: flat-top, in columns, so neighbouring hexes on one level share edges, with a raised hex drawn higher, where the art shows its platform's top. Each board SHALL show the game's board name (its id) beside its number, on the picker tile and in the large viewer's title. The large viewer SHALL show a legend naming the three marked kinds. A map served without a board grid, or a board whose art size has no fitted placement, SHALL show the plain picture.

#### Scenario: A board as the deploy screen shows it

- **GIVEN** the season's map pool includes `EC1_09` with spawn set 2
- **WHEN** the player opens it in the large viewer
- **THEN** its picture is cropped to its 7 x 9 grid, five hexes are outlined as the player's deployment, five as the enemy's, the title names the board `EC1_09` and a legend explains the marked hexes

#### Scenario: No board grid

- **GIVEN** a map served without a board grid
- **WHEN** the map picker shows it
- **THEN** it shows the board's plain picture
