## MODIFIED Requirements

### Requirement: Leaderboard shows the best hits per encounter

The Leaderboard tab SHALL answer "What are the best single hits on each boss, and which teams landed them?" from the summary's `enemies[].topHits`. A control bar SHALL hold a Boss top N stepper (1–5, default 5), a Prime top N stepper (1–5, default 3), the note "Max 5 per encounter", and "6 bosses · 12 primes from your boss pick". The tab SHALL have no boss control of its own; the shell's pick decides the cards.

The cards SHALL come the highest rarity first and a rarity's sets in fight order (Mythic 1, 2, 3, then Legendary 1 to 5). With primes in the filter, each boss set SHALL be one row as it stands in the game: left prime, boss, right prime, three across on desktop; a slot with no hits in the filter keeps its column empty. Two primes with the same unit (Silent King's two Menhirs) SHALL be two cards. With no prime in the filter, the boss cards SHALL sit under a "Bosses" heading, three across on desktop.

A card SHALL show the encounter icon, name, rarity, set and HP, and a capture button. Its rows show a rank badge (gold, silver, bronze for 1–3, then neutral), the label with a "You" chip, a team strip (18px) or "Team hidden", and damage. A faint bar behind each row shows its share of the card's top hit. Ties SHALL share a rank. A card shows only real rows, and a card with no hits in the filter SHALL be left out.

#### Scenario: Worked example of the bar

- **GIVEN** Legendary `guildBossAvatarMortarion` top hits of 3,100,000, 2,480,000 and 2,480,000
- **WHEN** the card shows them
- **THEN** the ranks read 1, 2, 2, and the bars fill 100%, 80% and 80% (2,480,000 / 3,100,000 = 0.80)

#### Scenario: A set as one row

- **GIVEN** the filter's encounters are All and Mythic 2 is Silent King with Menhir as both primes
- **WHEN** a member opens Leaderboard on desktop
- **THEN** the Mythic 2 row reads Menhir (left prime), Silent King, Menhir (right prime), each with its own hits, and it sits above every Legendary row
