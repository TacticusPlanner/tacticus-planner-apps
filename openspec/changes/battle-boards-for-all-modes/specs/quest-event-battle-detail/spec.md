## MODIFIED Requirements

### Requirement: The board image is shown with an unavailable state

The detail SHALL show the board for the served `boardId` and `spawnPointsSet` with the shared board preview (`battle-board-preview`). On desktop the board SHALL sit beside the enemies; on mobile it SHALL be in a "Board" disclosure, collapsed by default. A board with neither art nor grid, or art that fails to load, SHALL show the "Map not available" placeholder used by the LE preview.

#### Scenario: Missing board

- **GIVEN** a `boardId` with no shipped art and no `battle-boards` record
- **THEN** the placeholder shows, and the rest of the detail renders
