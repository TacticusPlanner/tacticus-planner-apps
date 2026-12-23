## MODIFIED Requirements

### Requirement: The Guild Raid landing opens the role's first page

`/guild/raid` SHALL redirect, keeping the query, to the first page the guild set for the caller's role group: the Leaders setting for Leaders, Co-Leaders and Officers, and the Members setting for Members. The built pages are Overview, Your overview, Damage, Leaderboard, Loops, Performance, History and Tokens, in that nav order. When the set page is hidden from the role, or is one this version of the app does not know, it SHALL redirect to the role's first visible built page. While the settings load it SHALL show the Guild Raid skeleton. When they fail to load, it SHALL redirect to Damage.

#### Scenario: Member with the default settings

- **GIVEN** a guild with no stored settings (Members' first page Your overview)
- **WHEN** a Member opens `/guild/raid`
- **THEN** they land on `/guild/raid/your-overview`

#### Scenario: Leader with the default settings

- **GIVEN** a guild with no stored settings (Leaders' first page Overview)
- **WHEN** an Officer opens `/guild/raid`
- **THEN** they land on `/guild/raid/overview`

#### Scenario: Overview set but hidden from Members

- **GIVEN** a guild whose Members setting is Overview, with the default hidden pages
- **WHEN** a Member opens `/guild/raid`
- **THEN** they land on `/guild/raid/your-overview`

#### Scenario: Officer with Leaderboard set

- **GIVEN** a guild whose Leaders setting is Leaderboard
- **WHEN** an Officer opens `/guild/raid`
- **THEN** they land on `/guild/raid/leaderboard`

#### Scenario: Officer with Tokens set

- **GIVEN** a guild whose Leaders setting is Tokens
- **WHEN** an Officer opens `/guild/raid`
- **THEN** they land on `/guild/raid/tokens`

#### Scenario: Tokens set but hidden from Members

- **GIVEN** a guild whose Members setting is Tokens and that hides Tokens from Members
- **WHEN** a Member opens `/guild/raid`
- **THEN** they land on `/guild/raid/your-overview`

### Requirement: Leaders choose which Guild Raid pages Officers and Members see

The Raid defaults card SHALL hold "Who sees each page": a row per built Guild Raid page with a switch for Officers and one for Members, on when that group sees the page, saved as it changes like the card's other fields. Leaders and Co-Leaders SHALL see every page, and Your overview SHALL never be hidden, so it has no row. The guild Overview SHALL be hidden from Members until a leader shows it (the API's default).

A page hidden from the caller's role SHALL be left out of the Guild nav once the guild pages have read the settings (the nav never reads them itself), and opening it SHALL send the caller to their role's first visible page, keeping the query. `/guild/raid` SHALL skip a first page that is hidden from the role in the same way. A role that sees no built page SHALL be sent to Guild Members.

#### Scenario: Leader hides Loops from Members

- **GIVEN** a confirmed Leader on Guild Settings › Raid
- **WHEN** they switch off Loops under Members
- **THEN** the settings save with `hiddenPages.members` holding `loops`, and a Member no longer has Loops in the Guild nav

#### Scenario: Rows for the new pages

- **GIVEN** a guild with no stored settings
- **WHEN** a confirmed Leader opens Guild Settings › Raid
- **THEN** Overview and History each have a row, with Overview off for Members and every other switch on

#### Scenario: Officer opens a hidden page

- **GIVEN** a guild that hides Damage from Officers
- **WHEN** an Officer opens `/guild/raid/damage?season=113`
- **THEN** they land on `/guild/raid/overview?season=113`, their first visible page
