## MODIFIED Requirements

### Requirement: The header names the featured hero and the lineup rules

The header SHALL show the featured hero's localized name (the quest picker beside it carries the hero's portrait, larger than its list items), whether the player owns them and their current shards as a number with the hero's own shard icon (from synced player data), the allowed factions and the enemy factions as two shared allowed-factions chips side by side in one row (each with its word, "Allowed" and "Enemies", on a phone too, and every faction named in its hint), and the countdown ("Starts in", "Ends in"); the picker already shows the dates, so the header SHALL NOT repeat the event window. An info hint beside the name ("Lineup rule"; tooltip on hover, popover on tap) SHALL state that the featured hero must be deployed in every battle and plays at the tier's rarity cap with +20% health, armour and damage. The header SHALL take two rows: the name with its hint, the preview label and the countdown, then the ownership and shards followed in the same row by the payoff; on a wide screen the faction chips SHALL sit to the right of these rows, on a phone below them, and on a phone the Quest Bundle part SHALL start its own line. The payoff SHALL say the most shards the quest pays the hero and where they take them, without and with the Quest Bundle ("Quest +17 [shard] → <result> · Quest Bundle +119 [shard] → <result>"), the result being "unlocks", "N short", the last star step covered as the compact progression icon, or "no new star" (spec: quest-event-rewards walk), and only the shard counts without synced data. "Quest Bundle" SHALL scroll to the bundle's offer card when the catalog serves one. An info hint SHALL break it down: 1 shard per battle's first medal, 2 more per medal with the bundle, the shards held, the unlock cost or the steps covered, and that orbs are not counted. An unresolved hero id SHALL show the raw id.

#### Scenario: Nubari not owned

- **GIVEN** the player does not own `astarEradicator` and has 12 of its shards
- **THEN** the header shows Nubari, "Not owned" with 12 and Nubari's shard icon, allowed factions Adeptus Astartes, Ultramarines, Sisterhood and Blood Angels, and enemy faction Black Legion

#### Scenario: Payoff without synced data

- **GIVEN** no synced player data
- **THEN** the payoff row shows "+17" and "+119" with the hero's shard icon, for the quest and the Quest Bundle
