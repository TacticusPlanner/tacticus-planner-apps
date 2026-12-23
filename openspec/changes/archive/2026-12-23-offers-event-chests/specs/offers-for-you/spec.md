## MODIFIED Requirements

### Requirement: For you values read as days of energy

In For you prices, each offer SHALL also show its value in days of the player's daily energy (value ÷ (daily energy × BS per energy)), and rows, sorting and the offer details SHALL use the player's values. An event's chest SHALL show both in its details only: a player opens a chain in its order, so its rows are not there to compare values.

#### Scenario: Days of energy

- **GIVEN** a Daily energy setting of 600 at 0.5 BS per energy
- **WHEN** an offer is worth 1,402.5 BS for the player
- **THEN** its row reads "4.7 days of energy"
