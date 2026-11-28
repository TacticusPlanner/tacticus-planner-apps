## ADDED Requirements

### Requirement: Leaderboard shows the best hits per encounter

The Leaderboard tab SHALL answer "What are the best single hits on each boss, and which teams landed them?" from the summary's `enemies[].topHits`. A control bar SHALL hold a Boss top N stepper (1–5, default 5), a Prime top N stepper (1–5, default 3), the note "Max 5 per encounter", and "6 bosses · 12 primes from your boss pick". The tab SHALL have no boss control of its own; the shell's pick decides the cards. Boss cards come first, then prime cards, each group under its heading in fight order, three across on desktop.

A card SHALL show the encounter icon, name, rarity, set and HP, and a capture button. Its rows show a rank badge (gold, silver, bronze for 1–3, then neutral), the label with a "You" chip, a team strip (18px) or "Team hidden", and damage. A faint bar behind each row shows its share of the card's top hit. Ties SHALL share a rank. A card shows only real rows, and a card with no hits in the filter SHALL be left out. "Show N more primes" reveals prime cards past the first row.

#### Scenario: Worked example of the bar

- **GIVEN** Legendary `guildBossAvatarMortarion` top hits of 3,100,000, 2,480,000 and 2,480,000
- **WHEN** the card shows them
- **THEN** the ranks read 1, 2, 2, and the bars fill 100%, 80% and 80% (2,480,000 / 3,100,000 = 0.80)

### Requirement: Leaderboard follows the level

Below Whole guild, others' rows SHALL read "Guildmate", a team used by fewer than 3 players SHALL show "Team hidden", and the caller's rows stay named. At Own hits only, the guild's top hits are hidden: each card shows the caller's best hit per encounter from their own `players` row, with no team, and a notice that the guild's best hits are hidden.

#### Scenario: Member

- **GIVEN** a confirmed Member whose 2,010,000 is fourth on Legendary Magnus
- **WHEN** they open Leaderboard
- **THEN** rows 1–3 and 5 read "Guildmate", and row 4 reads their label with "You", tinted

### Requirement: Leaderboard on mobile jumps between bosses

On mobile, the tab SHALL show "Jump to" chips per boss, one card per row, and rows on two lines (rank, label, damage; then the team strip), with prime cards collapsed behind a button.

#### Scenario: Jump

- **WHEN** a member on mobile taps the "Magnus" chip
- **THEN** the page scrolls to Magnus's card
