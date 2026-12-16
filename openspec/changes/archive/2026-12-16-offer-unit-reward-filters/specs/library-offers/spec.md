## MODIFIED Requirements

### Requirement: Offers can be searched, filtered and sorted

The page SHALL filter offers by a text search over the offer id and reward types, by category, by kind of reward (orbs, upgrades, items, ability badges or MoW components) and by unit (a character or MoW whose shards the offer pays or that it unlocks), and SHALL sort by multiple (default, highest first), Blackstone value or price.

#### Scenario: Filter by category

- **WHEN** the user picks the category `HRE Offers`
- **THEN** only offers of that category are listed

#### Scenario: Filter by unit

- **WHEN** the user picks Zapspitta in the Unit filter
- **THEN** only offers paying `shards_orksWeirdboy` are listed

#### Scenario: Filter by kind of reward

- **WHEN** the user picks Orbs in the Reward filter
- **THEN** only offers paying ascension orbs are listed

## ADDED Requirements

### Requirement: Event names carry the featured hero

A battle pass, Quest event, Hero Release Event or Legendary Event pass section SHALL name its featured hero after the event name: the Hero Release Event's own hero, else the hero whose shards the event's offers pay most.

#### Scenario: Quest event with its hero

- **WHEN** Quest event 91's bundle pays Zapspitta shards
- **THEN** its section is titled "Quest event 91 (Zapspitta)"
