## ADDED Requirements

### Requirement: Each shard source shows what matching the bundle takes

"Where to get them" SHALL show, for each source on its own, what getting the bundle's shards (shards per medal × 51) takes: for a campaign node, the days at its daily attempts and the energy; for a shop offer, the days at its expected daily supply and the currency, or "not in stock" when it has none.

#### Scenario: A node

- **GIVEN** a node with a 50% chance, 6 attempts a day and 10 energy per raid, and the bundle's 102 shards
- **THEN** the node shows "about 34 days" and 2,040 energy

#### Scenario: A rare shop offer

- **GIVEN** a Rogue Trader offer of 5 shards for 20 currency, in stock 10% of Mondays
- **THEN** it shows about 1,428 days, so the player sees it is no real source
