## MODIFIED Requirements

### Requirement: The Guild Raid landing opens the role's first page

`/guild/raid` SHALL redirect, keeping the query, to the first page the guild set for the caller's role group: the Leaders setting for Leaders, Co-Leaders and Officers, and the Members setting for Members. The built pages are Your overview, Damage, Leaderboard, Loops, Performance and Tokens, in that nav order. When the set page is not built yet, or is hidden from the role, it SHALL redirect to the role's first visible built page. While the settings load it SHALL show the Guild Raid skeleton. When they fail to load, it SHALL redirect to Damage.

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

#### Scenario: Officer with Tokens set

- **GIVEN** a guild whose Leaders setting is Tokens
- **WHEN** an Officer opens `/guild/raid`
- **THEN** they land on `/guild/raid/tokens`

#### Scenario: Tokens set but hidden from Members

- **GIVEN** a guild whose Members setting is Tokens and that hides Tokens from Members
- **WHEN** a Member opens `/guild/raid`
- **THEN** they land on `/guild/raid/your-overview`

### Requirement: Guild Settings is split into categories

Guild Settings SHALL show its cards under underline tabs, one route per category, below the guild summary:

- **General** (`/guild/settings/general`): the Players card for confirmed leaders and the Guild API key.
- **Raid** (`/guild/settings/raid`): Raid access, then for confirmed leaders the Raid defaults card.
- **Tokens** (`/guild/settings/tokens`): the Tokens card, for confirmed Leaders and Co-Leaders only.
- **Personal** (`/guild/settings/personal`): the caller's Raid readiness switch.

The Tokens tab SHALL be left out for every other caller, and its route SHALL redirect them to General. `/guild/settings` SHALL redirect to General, and links into Guild Settings SHALL open the category that holds what they point at. The Guild menu's Settings item SHALL stay selected on every category. The tabs SHALL stay tabs on a phone and scroll sideways when they don't fit.

#### Scenario: A link to review claims

- **GIVEN** a confirmed Leader with player claims waiting
- **WHEN** they follow "Review" in the claims notice
- **THEN** Guild Settings opens on General, where the Players card is

#### Scenario: Opening the raid settings

- **WHEN** a confirmed Leader opens `/guild/settings/raid`
- **THEN** the Raid tab is selected and shows Raid access, then Raid defaults

#### Scenario: A Member opens the Tokens category

- **WHEN** a Member opens `/guild/settings/tokens`
- **THEN** they land on `/guild/settings/general`, and the tabs read General, Raid, Personal

## ADDED Requirements

### Requirement: Leaders set the guild's tokens expectations

The Tokens category SHALL hold a Tokens card, saved as each field changes through the Raid settings save (the same revision, the "Last changed by" line and the conflict message as the Raid defaults card):

- **Tokens per season:** a segmented "Fixed · From season length" control.
  - Fixed shows a number field from 1 to 100 (`tokens.perSeason`).
  - From season length shows "Tokens per day" from 1 to 10 (`tokens.perDay`) and the result, "= 28 per season (14 days of tokens)", from the newest stored season's `tokenDays`, or 14 while no season is stored. When the newest season's `tokenDays` is null, the count falls back to `tokens.perSeason`, as the API does, and the result reads "= 28 per season (season length unknown)". A hint says tokens keep regenerating on the day between seasons.
- **Colour bands:** "Full spend at" and "Warn below" steppers from 0 to the tokens per season. Warn below never goes past Full spend at, and lowering the tokens per season pulls both down to fit. The card says "Players under Warn below show red, and those from Warn below up to Full spend at show amber".
- **Let members set their own bands:** a switch (`tokens.allowPersonalBands`).

The card SHALL say these apply to the Tokens page for everyone in the guild. The save SHALL send `tokens` with the other settings, and the client SHALL never send values the API refuses. Every card that edits the Raid settings SHALL share one save queue, so a change made while another card's save is on its way goes out on the revision that save returns.

#### Scenario: Leader switches to per-day tokens

- **GIVEN** a confirmed Leader with the default tokens settings
- **WHEN** they choose From season length with 2 tokens per day
- **THEN** the card reads "= 28 per season (14 days of tokens)", the save sends `tokens` `{ mode: PerDay, perSeason: 28, perDay: 2, fullSpendAt: 26, warnBelow: 23, allowPersonalBands: true }`, and Tokens reads "Out of 28 per season"

#### Scenario: Three tokens a day

- **WHEN** the Leader sets 3 tokens per day
- **THEN** the card reads "= 42 per season (14 days of tokens)", and the steppers go up to 42

#### Scenario: Lowering the tokens pulls the bands down

- **GIVEN** bands 26 / 23
- **WHEN** a Leader sets Fixed tokens per season to 20
- **THEN** the bands become 20 / 20 and the save sends them

### Requirement: Guild Settings' Tokens category has a tour step

The Guild Settings tour on the Tokens category SHALL visit the Tokens card's three sections (`guild-raid-tokens-per-season`, `guild-raid-tokens-bands`, `guild-raid-tokens-personal`) on desktop and mobile.

#### Scenario: Tour

- **WHEN** a Leader replays the tour on Guild Settings › Tokens
- **THEN** it visits tokens per season, the colour bands and the personal-bands switch
