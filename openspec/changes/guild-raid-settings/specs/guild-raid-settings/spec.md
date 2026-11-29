## Purpose

The Guild Raid settings a guild's leaders set for everyone: the first Guild Raid page per role group, the default filters every Guild Raid page opens with, and the season's boss and prime modifiers, edited in Guild Settings and applied on the Guild Raid pages.

## ADDED Requirements

### Requirement: Leaders edit the Raid defaults in Guild Settings

Guild Settings SHALL show a **Raid defaults** card, below the raid access card, to a confirmed Leader or Co-Leader, and to no one else. It SHALL hold:

| Field                                           | Control                                                                                                                          |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| First page for Leaders, Co-Leaders and Officers | select of the Guild Raid pages the app has built (Damage, Leaderboard, Loops in this change)                                     |
| First page for Members                          | the same select                                                                                                                  |
| Bosses                                          | Automatic ("the two highest rarities with a boss hit") or Custom, which opens the boss × rarity grid of the latest stored season |
| Encounters, Damage, Kills                       | the same segmented controls and switch as the Guild Raid filters                                                                 |

A stored first page the app has not built yet (for example Overview) SHALL show as that page's name with "Not built yet, opens Damage". Under the fields SHALL sit "Last changed by <player> · <date, time>", or "Not changed yet", and the Save and Discard buttons. Both are disabled while nothing has changed, and Save shows progress while saving. A saved change SHALL apply on everyone's next visit.

#### Scenario: Leader changes the Members' first page

- **GIVEN** a confirmed Leader on Guild Settings
- **WHEN** they pick Loops for Members and press Save
- **THEN** the card shows "Last changed by" with their player name and the time, and a Member who next opens `/guild/raid` lands on Loops

#### Scenario: Someone else saved first

- **GIVEN** two Leaders who opened Guild Settings at the same revision
- **WHEN** the first saves and then the second saves
- **THEN** the second sees "Another leader changed these settings. Their values are shown now.", the card shows the stored values, and nothing of theirs is saved

#### Scenario: Officer

- **WHEN** a confirmed Officer opens Guild Settings
- **THEN** no Raid defaults card is shown

#### Scenario: No stored season

- **GIVEN** a guild with no stored raid season
- **WHEN** a Leader opens the Raid defaults card
- **THEN** Custom bosses is disabled with "Available once the guild has a stored raid season", and every other field works

### Requirement: Leaders edit the season's modifiers in Guild Settings

Guild Settings SHALL show a **Boss and prime modifiers** card to a confirmed Leader or Co-Leader, for the guild's latest stored season. It lists the season's Legendary and Mythic encounters in fight order, grouped by rarity and set, each with its portrait, name and a text field (at most 60 characters, placeholder "Add a modifier"). "Copy from Season N" SHALL offer the guild's earlier stored seasons. Picking one fills the fields of the encounters both seasons share and leaves the rest as they are, without saving. Save and Discard work as on the Raid defaults card. Texts are shown as typed and are not translated.

The card SHALL show a skeleton while loading, "Couldn't load the modifiers" with Retry on failure, and "Modifiers open once the guild has a stored raid season" when there is none.

#### Scenario: Copy from last season

- **GIVEN** season 114 with empty fields and season 113 with a modifier on Legendary set 2's boss
- **WHEN** a Leader picks "Copy from Season 113"
- **THEN** that boss's field in season 114 holds the text, Save becomes enabled, and nothing is stored until they press it

### Requirement: The Guild Raid landing opens the role's first page

`/guild/raid` SHALL redirect, keeping the query, to the first page the guild set for the caller's role group: the Leaders setting for Leaders, Co-Leaders and Officers, and the Members setting for Members. When that page is not built yet, it SHALL redirect to Damage. While the settings load it SHALL show the Guild Raid skeleton. When they fail to load, it SHALL redirect to Damage.

#### Scenario: Member with the default settings

- **GIVEN** a guild with no stored settings (Members' first page Your overview, not built yet)
- **WHEN** a Member opens `/guild/raid`
- **THEN** they land on `/guild/raid/damage`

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

### Requirement: The Loops dialog shows the season's modifiers

The Loops boss dialog SHALL show the shown season's modifier under the boss and under each prime that has one, and nothing where the text is empty. The modifiers SHALL be read once per season with the page. A failed read or a caller without modifier access SHALL show the dialog without modifiers and without an error.

#### Scenario: Boss with a modifier

- **GIVEN** season 114 with "+50% crit damage" on Legendary set 2's boss and no prime modifiers
- **WHEN** a Member opens that boss's Loops dialog
- **THEN** the boss shows "+50% crit damage" and neither prime shows a modifier line

### Requirement: Guild Settings' tour covers the new cards

The Guild Settings tour SHALL add one step for the Raid defaults card and one for the modifiers card, on desktop and mobile, shown only to callers who see the cards. Their text SHALL exist in en, de, es and fr.

#### Scenario: Leader replays the tour

- **WHEN** a confirmed Leader replays the Guild Settings tour
- **THEN** it highlights the Raid defaults card and then the modifiers card after the existing steps
