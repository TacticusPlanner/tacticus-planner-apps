## ADDED Requirements

### Requirement: Farming estimates count every shard source a new goal starts with

A chain's farming days SHALL count the unit's reachable campaign nodes and:

- for an ascension, Onslaught at the player's saved sector for the unit's alliance, for regular and Mythic shards; an unlock never counts Onslaught;
- for an unlock or an ascension of a unit whose regular shards no reachable campaign node drops, every daily-shop offer of those regular shards. Mythic-shard offers are not counted.

Mythic shards SHALL come only from Onslaught. A chain with shards that no counted source supplies cannot be estimated and is not recommended.

#### Scenario: Onslaught shortens an ascension

- **GIVEN** an ascension needs 12 shards, a campaign node gives 1 a day and the saved Onslaught sector gives 3 a day
- **WHEN** its farming days are estimated
- **THEN** it takes 3 days instead of 12

#### Scenario: Shop-only unit is estimated

- **GIVEN** no reachable campaign node drops a unit's shards and a shop sells 2 of them a day
- **WHEN** an ascension that needs 12 shards is estimated
- **THEN** it takes 6 days instead of being left out

#### Scenario: Unlock does not count Onslaught

- **GIVEN** a unit that is not owned, with no reachable campaign node and no shop offer for its shards, and a saved Onslaught sector
- **WHEN** its unlock is estimated
- **THEN** it cannot be estimated
