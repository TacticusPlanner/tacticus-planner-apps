## ADDED Requirements

### Requirement: Performance on a summarised season

On a season with detail `Summary`, Performance SHALL show its four charts, the breakdown, the Player select, the exclusions and one player's summary bar and per-boss charts from the summary, as on a full season. In one player's view, the hit strip SHALL be replaced by the "Detail isn't kept" note (see `guild-performance-shell`).

#### Scenario: One player on a summarised season

- **GIVEN** season 110 with detail `Summary`
- **WHEN** a Whole guild member opens Varro's view
- **THEN** the summary bar and the two per-boss charts show, and the note stands where the hit strip was
