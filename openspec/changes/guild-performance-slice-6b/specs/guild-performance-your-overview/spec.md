## MODIFIED Requirements

### Requirement: Your season sums up the caller's season

Your overview SHALL follow the shell's season and filters, with no Player select, and open with a "Your season" card: the caller's label, a "You" chip, the season line, a capture button, and four stats from the caller's `players` row.

The season line SHALL read:

- "Season 115 · day 9 of 13" when the shown season is live and its dates are known, with N and M worked out as on Tokens (see `guild-performance-tokens`)
- "Season 114 · Nov 18 – Dec 1" for a final season with known dates: the dates of `startsAt` and `endsAt`, short, in the viewer's locale and time zone
- "Season N" alone when the dates are null

The stats:

| Stat          | Value       | Caption                                                                                                                 |
| ------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------- |
| Your damage   | `damage`    | "+27% vs fair share (17.19M)", band coloured; fair share = `overall.hits` × `overall.averageDamage` ÷ `overall.players` |
| Your hits     | `hits`      | "+ N bombs" from `bombs` while the damage filter is Battle, then "· guild H hits" from `overall.hits`                   |
| Your PI       | `pi`        | "+9% vs guild average", band coloured                                                                                   |
| Your best hit | `maxDamage` | the encounter of their best hit, plus "· the guild's best there" when it equals that enemy's `maxDamage`                |

"Your PI" SHALL carry the "About PI" popover, and "Your damage" the "About fair share" popover while a fair share shows (spec: guild-performance-performance). A caption part whose source is null at the caller's level SHALL be left out.

#### Scenario: Worked example

- **GIVEN** a caller row with `damage` 21,840,000, `hits` 16, `bombs` 3, `pi` 1.09, and `overall` with `hits` 386, `players` 24, `averageDamage` 1,068,800
- **WHEN** they open Your overview with the default filter
- **THEN** fair share is 386 × 1,068,800 ÷ 24 = 17,189,867 ("17.19M"), damage reads "21.84M" with "+27% vs fair share (17.19M)" in green, hits read "16" with "+ 3 bombs · guild 386 hits", and PI reads "1.09" with "+9% vs guild average" in amber

#### Scenario: Own hits only

- **GIVEN** a caller at Own hits only, where `overall.hits`, `overall.players` and enemies' `maxDamage` are null
- **WHEN** they open Your overview
- **THEN** damage has no fair-share caption, hits show "+ 3 bombs" with no guild count, and the best hit names only its encounter

#### Scenario: Live season day

- **GIVEN** live season 115 from 2026-12-02T10:00Z to 2026-12-15T10:00Z, read at 2026-12-10T18:00Z
- **WHEN** a Member opens Your overview on season 115
- **THEN** the season line reads "Season 115 · day 9 of 13"

#### Scenario: Final season dates

- **GIVEN** final season 114 from 2026-11-18T10:00Z to 2026-12-01T10:00Z
- **WHEN** an en-US viewer opens Your overview on season 114
- **THEN** the season line reads "Season 114 · Nov 18 – Dec 1"
