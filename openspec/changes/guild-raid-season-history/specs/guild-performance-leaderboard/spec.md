## ADDED Requirements

### Requirement: Leaderboard on a summarised season

On a season with detail `Summary`, Leaderboard SHALL show its cards from `enemies[].topHits` as on a full season. A summarised season keeps one best hit per player per encounter, so each player SHALL appear at most once on a card. Each row SHALL show the team of that best hit, with the same team hiding as on a full season. The cards SHALL show no detail-isn't-kept note.

Below the top-N controls, a muted line SHALL read "Season 110 is kept as a summary: a card's hits are each listed player's highest on that boss or prime, so a player appears once." It SHALL NOT show on a full season, nor at Own hits only, where each card already shows the caller's own best hit.

#### Scenario: A summarised card

- **GIVEN** season 110 with detail `Summary`, where on Mythic Mortarion Varro's best hits were 900,000 and 850,000 and Kael's best was 700,000
- **WHEN** a member opens Leaderboard
- **THEN** the card lists Varro 900,000 then Kael 700,000, each with the team of that hit, and the line says a card's hits are each listed player's highest on that boss or prime
