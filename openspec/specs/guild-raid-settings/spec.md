# guild-raid-settings Specification

## Purpose

The Guild Raid settings a guild's leaders set for everyone: the first Guild Raid page per role group, the default filters every Guild Raid page opens with, which pages each role sees, and what others' top hits hide, edited in Guild Settings and applied on the Guild Raid pages.

## Requirements

### Requirement: Leaders edit the Raid defaults in Guild Settings

Guild Settings SHALL show a **Raid defaults** card, below the raid access card, to a confirmed Leader or Co-Leader, and to no one else. It SHALL hold:

| Field                                           | Control                                                                                                                                                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| First page for Leaders, Co-Leaders and Officers | select of the Guild Raid pages the app has built (Damage, Leaderboard, Loops in this change)                                                                                                           |
| First page for Members                          | the same select                                                                                                                                                                                        |
| Bosses                                          | a segmented control, Automatic ("the loop: the season's five highest bosses") or Custom; Custom shows the set picker (a row per rarity, a chip per set led by its code) of the latest season with hits |
| Encounters, Damage, Kills                       | the same segmented controls and switch as the Guild Raid filters; Encounters defaults to Boss + primes                                                                                                 |

Custom SHALL be offered once a stored season has a boss hit (the summary's `latest`, the newest season with a hit), and a switch to it SHALL start from the loop's pairs that have hits. Without a stored season it reads "Available once the guild has a stored raid season"; with one that has no boss hit yet, "Available once Season N has a boss hit".

A stored first page the app has not built yet (for example Overview) SHALL show as that page's name with "coming soon · opens Damage until then". Like every planner setting, a field SHALL save as soon as it changes, with no Save or Discard button: the card shows the new value at once, and a failed save puts the previous value back with "Couldn't save the change". Changes made in quick succession SHALL be saved one after another, each on the revision the previous save returned. Under the fields SHALL sit "Last changed by <player> · <date, time>", or "Not changed yet". A saved change SHALL apply on everyone's next visit.

#### Scenario: Leader changes the Members' first page

- **GIVEN** a confirmed Leader on Guild Settings
- **WHEN** they pick Loops for Members
- **THEN** it is saved without a Save button, the card shows "Last changed by" with their player name and the time, and a Member who next opens `/guild/raid` lands on Loops

#### Scenario: Someone else saved first

- **GIVEN** two Leaders who opened Guild Settings at the same revision
- **WHEN** the first changes a field and then the second changes one
- **THEN** the second sees "Another leader changed these settings. Their values are shown now.", the card shows the stored values, and the second's change is not saved

#### Scenario: Officer

- **WHEN** a confirmed Officer opens Guild Settings
- **THEN** no Raid defaults card is shown

#### Scenario: Failed save

- **GIVEN** a Leader whose connection drops
- **WHEN** they switch Kills to Include
- **THEN** the switch goes back to Exclude and "Couldn't save the change" shows

#### Scenario: No stored season

- **GIVEN** a guild with no stored raid season
- **WHEN** a Leader opens the Raid defaults card
- **THEN** Custom bosses is disabled with "Available once the guild has a stored raid season", and every other field works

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

### Requirement: Guild Raid pages open with the guild's default filters

On every Guild Raid page that uses filters, the guild's default filters SHALL be what an omitted filter key in the URL means: `bosses`, `enc`, `dmg` and `kills`. The filter count badge, the "Default view" summary line and Reset SHALL measure against the guild default, and a filter equal to it SHALL be left out of the URL. Every summary and hits read SHALL send the filter explicitly. The view SHALL still persist across Guild Raid pages as before. Until the settings load, the page SHALL show its skeleton, not a view with the API's automatic filter. If they fail to load, the page SHALL use the API's automatic filter.

#### Scenario: Guild defaults to all encounters

- **GIVEN** a guild whose default Encounters is All
- **WHEN** a Member opens `/guild/raid/damage` with no query
- **THEN** the summary is read with Encounters All, the filter count is 0, and the summary line reads as the default view

#### Scenario: Member narrows to bosses

- **GIVEN** the same guild
- **WHEN** the Member picks Encounters Boss
- **THEN** the URL gains `enc=boss`, the count is 1, and Reset returns to All

### Requirement: Guild Settings' tour covers the new card

Each Guild Settings category SHALL have its own tour, which starts with the guild summary and the Sync and Delete actions. Raid's tour SHALL cover the Raid access card, then one step for the Raid defaults card, on desktop and mobile, shown only to callers who see the card. General's tour covers the Players table or cards and the Guild API key, and Personal's the Raid readiness switch. Their text SHALL exist in en, de, es and fr.

#### Scenario: Leader replays the tour

- **WHEN** a confirmed Leader replays the tour on Guild Settings' Raid tab
- **THEN** it highlights the Raid access card and then the Raid defaults card

### Requirement: Raid encounters go by their in-game names

Wherever a Guild Raid page or Guild Settings names an encounter, a prime that is a playable character SHALL go by that character's name from the catalog, as the game and V1 do (Blightbringer reads "Corrodius", Terminator "Baraqiel", Companion "Forcas"); any other encounter keeps its unit name. Where the game's config gives both primes of a set one unit, the name SHALL add the side's character: Silent King's primes read "Menhir – Hapthatra" (left) and "Menhir – Mesophet" (right), and both keep Menhir's portrait.

#### Scenario: Silent King's two primes

- **GIVEN** season 114, whose Mythic 2 primes are both Menhir in the config
- **WHEN** a member opens Leaderboard with all encounters
- **THEN** the Mythic 2 row reads "Menhir – Hapthatra", "Silent King" and "Menhir – Mesophet", each card with Menhir's portrait

### Requirement: Guild Settings is split into categories

Guild Settings SHALL show its cards under underline tabs, one route per category, below the guild summary: **General** (`/guild/settings/general`: the Players card for confirmed leaders and the Guild API key), **Raid** (`/guild/settings/raid`: Raid access, then for confirmed leaders the Raid defaults card) and **Personal** (`/guild/settings/personal`: the caller's Raid readiness switch). `/guild/settings` SHALL redirect to General, and links into Guild Settings SHALL open the category that holds what they point at. The Guild menu's Settings item SHALL stay selected on every category. A Tokens category joins with Slice 6b. The tabs SHALL stay tabs on a phone and scroll sideways when they don't fit.

#### Scenario: A link to review claims

- **GIVEN** a confirmed Leader with player claims waiting
- **WHEN** they follow "Review" in the claims notice
- **THEN** Guild Settings opens on General, where the Players card is

#### Scenario: Opening the raid settings

- **WHEN** a confirmed Leader opens `/guild/settings/raid`
- **THEN** the Raid tab is selected and shows Raid access, then Raid defaults

### Requirement: Leaders choose which Guild Raid pages Officers and Members see

The Raid defaults card SHALL hold "Who sees each page": a row per built Guild Raid page with a switch for Officers and one for Members, on when that group sees the page, saved as it changes like the card's other fields. Leaders and Co-Leaders SHALL see every page, and Your overview SHALL never be hidden, so it has no row. The guild Overview SHALL be hidden from Members until a leader shows it (the API's default).

A page hidden from the caller's role SHALL be left out of the Guild nav once the guild pages have read the settings (the nav never reads them itself), and opening it SHALL send the caller to their role's first visible page, keeping the query. `/guild/raid` SHALL skip a first page that is hidden from the role in the same way. A role that sees no built page SHALL be sent to Guild Members.

#### Scenario: Leader hides Loops from Members

- **GIVEN** a confirmed Leader on Guild Settings › Raid
- **WHEN** they switch off Loops under Members
- **THEN** the settings save with `hiddenPages.members` holding `loops`, and a Member no longer has Loops in the Guild nav

#### Scenario: Officer opens a hidden page

- **GIVEN** a guild that hides Damage from Officers
- **WHEN** an Officer opens `/guild/raid/damage?season=113`
- **THEN** they land on `/guild/raid/leaderboard?season=113`

### Requirement: Leaders set what others' top hits hide below Whole guild

The Raid defaults card SHALL hold "Privacy", saved as it changes like the card's other fields: "Show a team once this many players used it", a select from "1 player (every team)" to "10 players" (default 3), and a "Show names on others' top hits" switch (default off). The card SHALL say they apply to Officers and Members below Whole guild, and that the team minimum also decides the team breakdown.

Below Whole guild, another player's top hit SHALL show their name when the guild shows names and the caller's claim is confirmed, and "Guildmate" otherwise (an unconfirmed claim gets aggregates only) or when the API leaves the player out. The "Team hidden" tooltip SHALL read "Team hidden: fewer than N players used it" with the guild's minimum. In the access notice's lines, "Names on others' top hits" SHALL be ticked when the guild shows names, and "Teams fewer than N players used" SHALL be crossed out, or replaced by a ticked "Every team" when the minimum is 1. Until the settings load, the page SHALL assume the defaults.

#### Scenario: Leader shows names

- **GIVEN** a confirmed Leader on Guild Settings › Raid
- **WHEN** they switch on "Show names on others' top hits"
- **THEN** the settings save with `privacy.showNames` true, and a Member at Own hits and guild totals sees others' names on the Leaderboard

#### Scenario: Leader shows every team

- **GIVEN** a guild whose team minimum is 1
- **WHEN** a Member opens "What you can see"
- **THEN** it ticks "Every team" and has no "Teams fewer than N players used" line
