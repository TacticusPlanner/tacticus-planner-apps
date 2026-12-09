## MODIFIED Requirements

### Requirement: The rewards card lists the crate track

The Quest tab SHALL show a rewards card listing the 17 `quest-crates` records in order, each with its rewards as icons with amounts (an orb or badge with a null `alliance` uses the featured hero's alliance). Each reward icon, and each icon of the "Still to earn" strip, SHALL be a hint naming the reward and its amount: a tooltip on hover and focus, a popover on tap. Crates the current total reaches SHALL be marked opened with their points and accessible text; the next crate SHALL be highlighted with only the points still needed; later crates SHALL show their points. On both layouts the card SHALL follow the attempts card; on mobile it SHALL be a disclosure, collapsed by default.

#### Scenario: Next crate highlighted

- **GIVEN** a total of 2,300, with crate 5 at 2,000 and crate 6 at 2,500
- **THEN** crates 1 to 5 are marked opened and crate 6 shows "200 points to go" without repeating its 2,500 points

#### Scenario: Crates unavailable

- **GIVEN** `quest-crates` failed to load
- **THEN** the card shows an error with Retry, and the shard section still renders
