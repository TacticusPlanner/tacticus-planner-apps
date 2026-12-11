# guild-performance-your-overview Specification

## Purpose

The Guild Raid Your overview page: how the caller did this season against the guild, per encounter, and their best hits. Every member with raid access sees it.

## Requirements

### Requirement: Your season sums up the caller's season

Your overview SHALL follow the shell's season and filters, with no Player select, and open with a "Your season" card: the caller's label, a "You" chip, "Season N", a capture button, and four stats from the caller's `players` row:

| Stat          | Value       | Caption                                                                                                                 |
| ------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------- |
| Your damage   | `damage`    | "+27% vs fair share (17.19M)", band coloured; fair share = `overall.hits` × `overall.averageDamage` ÷ `overall.players` |
| Your hits     | `hits`      | "+ N bombs" from `bombs` while the damage filter is Battle, then "· guild H hits" from `overall.hits`                   |
| Your PI       | `pi`        | "+9% vs guild average", band coloured                                                                                   |
| Your best hit | `maxDamage` | the encounter of their best hit, plus "· the guild's best there" when it equals that enemy's `maxDamage`                |

"Your PI" SHALL carry the "About PI" popover, and "Your damage" the "About fair share" popover while a fair share shows (spec: guild-performance-performance). A caption part whose source is null at the caller's level SHALL be left out. Season dates are unknown, so no day count SHALL show.

#### Scenario: Worked example

- **GIVEN** a caller row with `damage` 21,840,000, `hits` 16, `bombs` 3, `pi` 1.09, and `overall` with `hits` 386, `players` 24, `averageDamage` 1,068,800
- **WHEN** they open Your overview with the default filter
- **THEN** fair share is 386 × 1,068,800 ÷ 24 = 17,189,867 ("17.19M"), damage reads "21.84M" with "+27% vs fair share (17.19M)" in green, hits read "16" with "+ 3 bombs · guild 386 hits", and PI reads "1.09" with "+9% vs guild average" in amber

#### Scenario: Own hits only

- **GIVEN** a caller at Own hits only, where `overall.hits`, `overall.players` and enemies' `maxDamage` are null
- **WHEN** they open Your overview
- **THEN** damage has no fair-share caption, hits show "+ 3 bombs" with no guild count, and the best hit names only its encounter

### Requirement: The caller's average is compared per encounter

Under Your season SHALL sit "Your average vs the guild's, per encounter": one row per enemy in the caller's row, in fight order, with the encounter icon, name and "Legendary 2 · Boss · 3 hits", a grey guild bar over a band-coloured "you" bar on one scale shared by every row (the largest value is full width), both values ("guild 1.60M", "you 2.21M"), and the signed % in the band colour. A key SHALL read "Guild avg · ≥ +20% · ±20% · < −20%".

#### Scenario: Row

- **GIVEN** a guild average of 1,600,000 and the caller's 2,210,000 on Hive Tyrant L2
- **WHEN** the row renders
- **THEN** it reads "guild 1.60M", "you 2.21M" and "+38%" in green

### Requirement: The caller's best hits are listed with their teams

"Your best hits" SHALL list the caller's top 5 hits in the filter by damage, from the hits read: rank, target ("Hive Tyrant · Legendary 2 · Boss": encounter, rarity and set, slot), the team strip, time, damage and the % against the enemy's guild average in the band colour. Below it, "All N of your hits on Damage" SHALL open Damage with the current season and filters and `hp` set to the caller. Below Whole guild it SHALL also read "Other members' hits are hidden by your guild's settings". Until the hits read succeeds, the list SHALL show a loading state (or an error with Retry) and Copy SHALL be off. Copy's counts SHALL be pluralised on their own ("12 hits + 1 bomb", "Legendary: 1 hit").

"Copy my season for Discord" SHALL copy plain text of the caller's own figures only: a first line "Season 114 · <label>: PI 1.09 · 21.84M damage · 16 hits + 3 bombs", then one line per rarity of their hits in the filter, highest first, "Legendary: 12 hits · average 1.37M · best 2.88M (Hive Tyrant)". It SHALL toast "Copied", or "Couldn't copy the summary" on failure.

#### Scenario: Fewer than five hits

- **GIVEN** a caller with 3 hits in the filter
- **WHEN** they open Your overview
- **THEN** the list shows 3 rows and the link reads "All 3 of your hits on Damage"

### Requirement: Your overview follows the level

Your overview SHALL be visible at every level except No access, and SHALL never be hidden by "Who sees each page". When the caller has no hits in the filter, the page SHALL show "None of your hits match these filters" in place of Your season and the best hits, keeping the per-encounter guild averages. At Guild totals (unconfirmed), it SHALL show the unconfirmed banner, "Your figures appear once a leader confirms you" in place of Your season and the best hits, and the guild averages per encounter only.

#### Scenario: Unconfirmed member

- **GIVEN** a Member waiting for confirmation
- **WHEN** they open Your overview
- **THEN** they see the banner and the guild averages, and no figures of their own

### Requirement: Your overview stacks on mobile

On mobile, the blocks SHALL stack at full width; the four stats SHALL become a 2 × 2 grid; per-encounter rows SHALL put the values under the bars; best hits SHALL become cards (damage and %, target, time, and the overlapped team stack).

#### Scenario: Phone

- **WHEN** a Member opens Your overview at 390px
- **THEN** every block fits the width without horizontal scrolling

### Requirement: Your overview has tour steps

The Guild Raid tour SHALL add Your overview steps after the shell's: Your season, the per-encounter comparison, and Your best hits with Copy for Discord, on desktop and mobile.

#### Scenario: Tour

- **WHEN** a Member plays the tour on Your overview
- **THEN** it visits the shell steps, then Your season, the comparison and the best hits
