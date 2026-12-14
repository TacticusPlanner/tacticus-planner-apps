## ADDED Requirements

### Requirement: Damage on a summarised season

On a season with detail `Summary`, these parts of Damage SHALL stay as on a full season, from the summary:

- the season totals line
- the detail card's header and capture button
- the four stats
- the best-hit row

The best-hit row SHALL show its hit's team, as on a full season.

The spread and the hit table, together with the hit list's Player, Target, Time and Team filters, SHALL be replaced by the "Detail isn't kept" note (see `guild-performance-shell`). On desktop, the note SHALL take the spread's and the table's place in the detail card. On mobile, it SHALL take the place of the stacked spread and hit cards. With those filters gone, a Target picked on a full season SHALL NOT narrow the header or the stats: they SHALL show every encounter in the view, and the pick SHALL apply again on a full season.

#### Scenario: A summarised season's best hit

- **GIVEN** season 110 with detail `Summary`, where Varro's best hit on the selection was 2,880,000
- **WHEN** a member opens Damage
- **THEN** the best-hit row reads Varro, 2,880,000, with that hit's team, and the "Detail isn't kept for Season 110" note stands where the spread and hit table were

#### Scenario: A Target picked on a full season

- **GIVEN** the Target filter picks one encounter on season 114
- **WHEN** the member switches to season 110 with detail `Summary`
- **THEN** the header and the stats are every encounter in the view, as with no Target picked
