## MODIFIED Requirements

### Requirement: The Quest Bundle has an offer card

When the catalog serves the quest's `bundle`, the page SHALL end with a Quest Bundle card, like Survival's offers: its US price, that it is bought once per quest, what the purchase pays at once (each reward with its icon and amount) and the featured hero's shards per medal with the total over 51 medals. The header's "Quest Bundle" label SHALL be a link that scrolls to it. With synced player data the card SHALL show the hero's progression now (or "Not owned"), where the quest's full shards take it, and where they take it with the bundle. It SHALL list the hero's other regular-shard sources as counts ("N campaign nodes · M shop offers", or that quests are the only source); "Where to get them" SHALL open each campaign node with its drop chance and energy per shard and each shop offer with its price, without needing a goal plan.

#### Scenario: Parasite bundle

- **GIVEN** the Parasite of Mortrex bundle at 1999 cents with 2 shards per medal
- **THEN** the card shows "$19.99" and "+102" shards over 51 medals

#### Scenario: Progression and other sources

- **GIVEN** Parasite of Mortrex at Epic 2 red stars with two campaign nodes and one shop offer for its shards
- **THEN** the card shows Now Epic 2, after the quest "no new star", with the bundle Epic 3, and "2 campaign nodes · 1 shop offer"
- **WHEN** the player taps "Where to get them"
- **THEN** the details list both nodes with their chance and energy per shard and the shop offer with its price
