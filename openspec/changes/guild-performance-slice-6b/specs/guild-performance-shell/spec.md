## MODIFIED Requirements

### Requirement: The Guild Raid pages share one route and layout

The app SHALL serve the Guild Raid pages at `/guild/raid/:page` under one shared layout, for a signed-in user whose guild is registered, with `:page` one of `your-overview`, `damage`, `leaderboard`, `loops`, `performance` or `tokens`. `/guild/raid` SHALL open the role's first page (see `guild-raid-settings`), and an unknown page SHALL redirect to `/guild/raid/damage`, keeping the query. A user without a registered guild SHALL be redirected to `/guild`, which shows the existing guild onboarding. The page SHALL read `GET guild` for the caller's `callerRaidAccess` and leader rights, and SHALL call no raid read when that level is `None`.

#### Scenario: Default tab

- **GIVEN** a guild with no stored Raid settings
- **WHEN** a Member opens `/guild/raid`
- **THEN** they land on `/guild/raid/your-overview`

#### Scenario: Unknown page

- **WHEN** a member opens `/guild/raid/readiness?season=113` before Readiness is built
- **THEN** they land on `/guild/raid/damage?season=113`

#### Scenario: Tokens' path

- **WHEN** a member whose role sees Tokens opens `/guild/raid/tokens`
- **THEN** Tokens opens

#### Scenario: No registered guild

- **GIVEN** a signed-in user whose guild is not registered
- **WHEN** they open `/guild/raid/loops`
- **THEN** they are redirected to `/guild`

#### Scenario: Your overview's path

- **WHEN** a member opens `/guild/raid/your-overview`
- **THEN** Your overview opens

## ADDED Requirements

### Requirement: A page that ignores the season and filters says so

A page that covers every season and ignores the filters (Tokens in this change) SHALL keep the toolbar in place with the Season select and the Filters control disabled and greyed. The Season select SHALL read "Last 12 seasons". Both SHALL stay focusable and say why on hover, focus and tap: "Tokens covers the last 12 seasons and ignores filters". The filter summary SHALL be left out. The page SHALL leave `season`, `bosses`, `enc`, `dmg`, `kills` and the other view keys in the URL untouched, so the next page opened from the nav keeps the view the previous one had. Refresh SHALL stay available to the roles that have it.

#### Scenario: From Damage to Tokens and back

- **GIVEN** a member on Damage with `season=113&enc=all`
- **WHEN** they open Tokens and then Damage from the nav
- **THEN** Tokens shows the Season select disabled with its reason, and Damage reopens on season 113 with `enc=all`
