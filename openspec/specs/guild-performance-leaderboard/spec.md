# guild-performance-leaderboard Specification

## Purpose

The Leaderboard tab of Guild Raid performance: the best hits per encounter for the season and filter, limited by the caller's raid access level.

## Requirements

### Requirement: Leaderboard shows the best hits per encounter

The Leaderboard tab SHALL answer "What are the best single hits on each boss, and which teams landed them?" from the summary's `enemies[].topHits`. A control bar SHALL hold a Boss top N stepper (1–5, default 5), a Prime top N stepper (1–5, default 3), the note "Max 5 per encounter", and "6 bosses · 12 primes from your boss pick". The tab SHALL have no boss control of its own; the shell's pick decides the cards.

The cards SHALL come the highest set first, top to bottom: Mythic 3, 2, 1, then Legendary 5 down to 1. With primes in the filter, each boss set SHALL be one row as it stands in the game: left prime, boss, right prime, three across on desktop; a slot with no hits in the filter keeps its column empty. Two primes with the same unit (Silent King's two Menhirs) SHALL be two cards. With no prime in the filter, the boss cards SHALL sit under a "Bosses" heading, three across on desktop.

A card SHALL show the encounter icon, name, rarity and set with the guild's average hit on that encounter ("Mythic 3 · avg 890.92K"; the rows already show the best hits), and a capture button. Its rows show a rank badge (gold, silver, bronze for 1–3, then neutral), the label with a "You" chip, a team strip (the compact `portrait-xs` stack: 32px portraits overlapping by 12px) or "Team hidden", and damage. A row SHALL be 52px tall, 56px on phones. A faint bar behind each row shows its share of the card's top hit. Ties SHALL share a rank. A card shows only real rows, and a card with no hits in the filter SHALL be left out.

#### Scenario: Worked example of the bar

- **GIVEN** Legendary `guildBossAvatarMortarion` top hits of 3,100,000, 2,480,000 and 2,480,000
- **WHEN** the card shows them
- **THEN** the ranks read 1, 2, 2, and the bars fill 100%, 80% and 80% (2,480,000 / 3,100,000 = 0.80)

#### Scenario: A set as one row

- **GIVEN** the filter's encounters are All and Mythic 2 is Silent King with Menhir as both primes
- **WHEN** a member opens Leaderboard on desktop
- **THEN** the Mythic 2 row reads Menhir (left prime), Silent King, Menhir (right prime), each with its own hits, below the Mythic 3 row and above every Legendary row

### Requirement: Leaderboard follows the level

Below Whole guild, others' rows SHALL read "Guildmate" unless the guild shows names, a team used by fewer players than the guild's team minimum SHALL show "Team hidden" (both from `privacy`, see `guild-raid-settings`), and the caller's rows stay named. At Own hits only, the guild's top hits are hidden: each card shows the caller's best hit per encounter from their own `players` row, with no team, and a notice that the guild's best hits are hidden.

#### Scenario: Member

- **GIVEN** a confirmed Member whose 2,010,000 is fourth on Legendary Magnus, in a guild that does not show names
- **WHEN** they open Leaderboard
- **THEN** rows 1–3 and 5 read "Guildmate", and row 4 reads their label with "You", tinted

### Requirement: Leaderboard on mobile jumps between bosses

On mobile, the tab SHALL show "Jump to" chips per boss, one card per row, and rows on two lines (rank, label, damage; then the team strip), with prime cards collapsed behind a button.

#### Scenario: Jump

- **WHEN** a member on mobile taps the "Magnus" chip
- **THEN** the page scrolls to Magnus's card
