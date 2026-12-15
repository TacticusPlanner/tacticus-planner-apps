## ADDED Requirements

### Requirement: Signed-in players can see offer values for them

For a signed-in player, the Offers page SHALL offer a For you view that re-prices each offer: shards of a hero count at the player's shard price for that hero up to what the player's goals need and at 8.75 BS beyond it; energy counts at the price of the last refill the player's Daily energy setting buys; other rewards keep their list price. It SHALL show the value in days of the player's daily energy.

#### Scenario: Shards a goal needs on an unlocked Elite node

- **GIVEN** a goal needs 100 shards of a hero whose Elite node the player has unlocked, and a Daily energy setting of 538 (0.5 BS per energy)
- **WHEN** an offer pays 50 of that hero's shards
- **THEN** For you prices them at about 4.6 BS each, not 35
