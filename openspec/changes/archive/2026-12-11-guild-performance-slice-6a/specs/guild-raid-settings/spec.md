## MODIFIED Requirements

### Requirement: The Guild Raid landing opens the role's first page

`/guild/raid` SHALL redirect, keeping the query, to the first page the guild set for the caller's role group: the Leaders setting for Leaders, Co-Leaders and Officers, and the Members setting for Members. The built pages are Your overview, Damage, Leaderboard, Loops and Performance, in that nav order. When the set page is not built yet, or is hidden from the role, it SHALL redirect to the role's first visible built page. While the settings load it SHALL show the Guild Raid skeleton. When they fail to load, it SHALL redirect to Damage.

#### Scenario: Member with the default settings

- **GIVEN** a guild with no stored settings (Members' first page Your overview)
- **WHEN** a Member opens `/guild/raid`
- **THEN** they land on `/guild/raid/your-overview`

#### Scenario: Leader with the default settings

- **GIVEN** a guild with no stored settings (Leaders' first page Overview, not built yet)
- **WHEN** an Officer opens `/guild/raid`
- **THEN** they land on `/guild/raid/your-overview`, the first visible built page

#### Scenario: Officer with Leaderboard set

- **GIVEN** a guild whose Leaders setting is Leaderboard
- **WHEN** an Officer opens `/guild/raid`
- **THEN** they land on `/guild/raid/leaderboard`
