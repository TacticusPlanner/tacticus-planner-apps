## ADDED Requirements

### Requirement: Loops on a summarised season

On a season with detail `Summary`, the API returns the loops the season kept when it was summarised or loaded. Loops SHALL show them as on a full season, with the same tiles, cards and level shaping, and SHALL show no detail-isn't-kept note.

#### Scenario: Loops of an old season

- **GIVEN** season 110 with detail `Summary`, whose first Mythic Magnus loop was killed
- **WHEN** a Whole guild member opens Loops
- **THEN** the cards show that loop as killed, and no "Detail isn't kept" note shows
