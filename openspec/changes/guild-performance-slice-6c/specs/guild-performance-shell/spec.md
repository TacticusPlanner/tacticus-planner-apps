## MODIFIED Requirements

### Requirement: The Guild Raid pages share one route and layout

The app SHALL serve the Guild Raid pages at `/guild/raid/:page` under one shared layout, for a signed-in user whose guild is registered, with `:page` one of `overview`, `your-overview`, `damage`, `leaderboard`, `loops`, `performance`, `history` or `tokens`. `/guild/raid` SHALL open the role's first page (see `guild-raid-settings`), and an unknown page SHALL redirect to `/guild/raid/damage`, keeping the query. A user without a registered guild SHALL be redirected to `/guild`, which shows the existing guild onboarding. The page SHALL read `GET guild` for the caller's `callerRaidAccess` and leader rights, and SHALL call no raid read when that level is `None`.

#### Scenario: Default tab

- **GIVEN** a guild with no stored Raid settings
- **WHEN** a Member opens `/guild/raid`
- **THEN** they land on `/guild/raid/your-overview`

#### Scenario: Unknown page

- **WHEN** a member opens `/guild/raid/scores?season=113`
- **THEN** they land on `/guild/raid/damage?season=113`

#### Scenario: Tokens' path

- **WHEN** a member whose role sees Tokens opens `/guild/raid/tokens`
- **THEN** Tokens opens

#### Scenario: Overview's path

- **WHEN** a member whose role sees the Overview opens `/guild/raid/overview`
- **THEN** the Overview opens

#### Scenario: No registered guild

- **GIVEN** a signed-in user whose guild is not registered
- **WHEN** they open `/guild/raid/loops`
- **THEN** they are redirected to `/guild`

#### Scenario: Your overview's path

- **WHEN** a member opens `/guild/raid/your-overview`
- **THEN** Your overview opens

### Requirement: Season, filters and player live in the URL and persist across pages

The page SHALL keep its view state in the query string, so a reload or a shared link reopens the same view. Because the nav links carry no query, opening another Guild Raid page from the nav SHALL keep the view the previous page had; a change on the same page, a reset to the defaults included, SHALL be taken as it is:

| Key             | Values                                                                                 | Omitted means                       |
| --------------- | -------------------------------------------------------------------------------------- | ----------------------------------- |
| `season`        | a stored season number                                                                 | the newest stored season (`latest`) |
| `bosses`        | comma-separated `<bossId>:<Difficulty>` pairs, sorted by difficulty then boss id       | the API's automatic pick            |
| `enc`           | `boss`, `primes`, `all`                                                                | `boss`                              |
| `dmg`           | `battle`, `bomb`, `all`                                                                | `battle`                            |
| `kills`         | `0`, `1`                                                                               | `0` (killing blows excluded)        |
| `hp`            | comma-separated guild player ids, the Damage hit list's Player filter                  | every player                        |
| `ht`            | comma-separated encounter keys, the Damage hit list's Target filter                    | every encounter                     |
| `hu`            | comma-separated hero and Machine of War ids, the Damage hit list's Team filter         | any team                            |
| `from`, `until` | ISO instants, the Damage hit list's Time filter                                        | no time limit                       |
| `pp`            | one guild player id, the player selected on Performance and History (Whole guild only) | the whole guild                     |
| `px`            | comma-separated guild player ids, Performance's excluded players (Whole guild only)    | no one excluded                     |

Switching tabs SHALL keep every key the destination tab uses. `pp` and `px` SHALL be dropped below Whole guild, and only Performance SHALL send `px` to the reads. An older link's `encounter=<key>` SHALL open as `ht=<key>`, and `player=<id>` as `hp=<id>`. Equal picks SHALL serialise to equal strings. The guild default is the API's automatic pick until Raid settings exists. A value the page cannot use (an unknown season, a malformed pair) SHALL be dropped from the URL, and the default applies.

#### Scenario: Pick survives a tab switch

- **GIVEN** a member on Damage who picked Legendary Magnus and Mythic Mortarion
- **WHEN** they switch to Leaderboard
- **THEN** the URL still carries `bosses=guildBossAvatarMagnus:Legendary,guildBossAvatarMortarion:Mythic`, and Leaderboard shows those two bosses only

#### Scenario: Reset

- **WHEN** a member with `enc=all&kills=1` presses Reset
- **THEN** `bosses`, `enc`, `dmg` and `kills` leave the URL and the automatic pick applies

### Requirement: A page that ignores the season and filters says so

A page that does not use the season or the filters SHALL keep the toolbar in place, with the controls it ignores disabled and greyed:

| Page     | Season select               | Filters   | Reason                                                     |
| -------- | --------------------------- | --------- | ---------------------------------------------------------- |
| Tokens   | disabled, "Last 12 seasons" | disabled  | "Tokens covers the last 12 seasons and ignores filters"    |
| Overview | disabled, "Live now"        | disabled  | "Overview shows the raid as it is now and ignores filters" |
| History  | disabled, "Last 12 seasons" | available | "History covers the last 12 seasons"                       |

A disabled control SHALL stay focusable and give the reason on hover, focus and tap. The filter summary SHALL be left out where Filters is disabled. The page SHALL leave `season`, `bosses`, `enc`, `dmg`, `kills` and the other view keys in the URL untouched, so the next page opened from the nav keeps the view the previous one had. Refresh SHALL stay available to the roles that have it.

#### Scenario: From Damage to History

- **GIVEN** a member on Damage with `season=113&enc=all`
- **WHEN** they open History from the nav
- **THEN** the Season select is disabled with its reason, Filters is available, and History uses `enc=all`

#### Scenario: From Damage to Tokens and back

- **GIVEN** a member on Damage with `season=113&enc=all`
- **WHEN** they open Tokens and then Damage from the nav
- **THEN** Tokens shows the Season select disabled with its reason, and Damage reopens on season 113 with `enc=all`
