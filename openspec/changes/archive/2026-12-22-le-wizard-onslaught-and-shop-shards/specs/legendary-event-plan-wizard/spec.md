## ADDED Requirements

### Requirement: Created goals keep the shard sources the estimate counted

Create SHALL save on each Unlock and Ascension goal the shard sources its farming estimate counted (`legendary-event-plan-generation`): the campaign, plus Onslaught and shop offers where they were counted. When only the campaign was counted, no source SHALL be saved, which means every campaign node.

#### Scenario: Ascension with a saved sector

- **GIVEN** the player saved the Xenos Onslaught sector and ticks a Xenos unit's ascension
- **WHEN** they press Create
- **THEN** the Ascension goal has the campaign and Onslaught selected as sources

### Requirement: The Upgrades step asks for a missing Onslaught sector

The Upgrades step SHALL show a one-line note, with a link to the Onslaught page inside, naming each alliance whose Onslaught sector is not saved while one of its units has an ascension that needs Mythic shards, or regular shards no reachable campaign node drops.

#### Scenario: Shop-only unit without a saved sector

- **GIVEN** the Xenos sector is not saved and a Xenos unit's shards come only from a shop
- **WHEN** the Upgrades step shows
- **THEN** the note reads "Onslaught shards not counted for 1 alliance" and names Xenos when opened
