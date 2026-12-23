## MODIFIED Requirements

### Requirement: Collection has a toolbar with search, sort, filters and quick filters

The Collection page SHALL show the page toolbar (`app-page-layout`) above the faction groups whenever the catalog has loaded. The toolbar SHALL contain:

- in its Find slot: a name search, a Filters control, while any filter is active a Clear filters action, then for a signed-in player the Select units button (see "Collection has a select mode for creating goals") and the Snapshots menu (`roster-snapshot-management`);
- in its View slot: the Layout control (see "Collection switches between the Cards and Roster views"), Group by (see "Faction grouping can be switched off") and a Sort control;
- on its chip row: the Owned only chip, then the quick-filter chips.

The Filters button's badge SHALL show how many standalone filters are set. Each standalone filter that is set counts as one, and a range with a lowest and a highest end counts as one. The search, the quick filter, the layout, the grouping and Owned only do not count. Clear filters SHALL remove the search, every standalone filter and the quick filter in one step, and leave the sort, the layout, the grouping and Owned only unchanged.

The quick-filter chips SHALL be a single-select group: selecting a chip selects that quick filter, and selecting the selected chip again clears it.

Each available quick-filter chip SHALL show, after its label, how many units it would list: the units that match the search, the standalone filters and Owned only together with that quick filter. The count SHALL be the chip's accessible description, not part of its name. A disabled chip SHALL show no count.

While the catalog is loading or has failed to load, the toolbar SHALL NOT be shown.

On desktop (at least 768px):

- Find SHALL lead the first row and the View controls SHALL sit at its right end; when the window is too narrow the View controls SHALL wrap under Find, still at the right, without truncating their labels;
- the Filters control SHALL open the standalone filter controls in a form-width dialog with its own Clear filters action and a Done action that closes it;
- the chip row SHALL stay on one line and scroll sideways when the chips do not fit, as on mobile.

On mobile (below 768px):

- the search and the Filters control SHALL fill the first row, with the toolbar's View button at its right; the View button SHALL open a "View options" sheet holding Layout, Group by and Sort, stacked and full width, closed by Done;
- the Filters control SHALL open the standalone filter controls in a bottom sheet with its own Clear filters action and a Done action that closes it;
- the chip row SHALL scroll sideways in one line;
- the page SHALL NOT scroll horizontally at 420px.

The standalone filter controls SHALL be split into five titled sections, in this order: **Unit** (Alliance, Faction, Unit type, Goals, Team), **Progression** (Rarity, Rank range, Stars range, the first and the second ability level range), **Attack** (Attack type, Hits, Attack range, Damage types), **Abilities** (Ability role, Ability target, Ability attack, Summons) and **Traits and more** (Traits, Movement, Shard source). Each section title SHALL be followed by how many of its filters are set, counted as for the Filters badge (for example "Attack · 2"), and SHALL show the title alone while none is set. A divider SHALL separate consecutive sections. Section titles and field labels SHALL use the regular UI text size; muted text is kept for hints such as the synced-roster note. In the desktop dialog each section SHALL be a fixed three-column grid: a single control takes one column, a range takes two, and the control after a range starts a new row, so every row starts at the left edge. In the mobile sheet each section SHALL stack one control per row.

#### Scenario: Filter sections show their active counts

- **GIVEN** the attack type ranged and a hits range from 2 to 3 are set, and no other standalone filter
- **WHEN** the user opens Filters
- **THEN** the sections read Unit, Progression, Attack · 2, Abilities and Traits and more, in that order

#### Scenario: A range ends its row in the desktop dialog

- **WHEN** the user opens Filters at 1280px
- **THEN** in Attack, Attack type and Hits share the first row, Attack range starts the second row, and Damage types starts the third

#### Scenario: Quick-filter chips show their counts

- **GIVEN** a synced player with the Xenos alliance filter set, of whose listed Xenos units 3 are ready to rank up
- **WHEN** the toolbar renders
- **THEN** the Ready to rank up chip shows 3 and is described as "3 units", and selecting it lists those 3 units

#### Scenario: The desktop chip row stays on one line

- **WHEN** Collection is viewed at 1280px with every quick-filter chip shown
- **THEN** the chips sit on one line that scrolls sideways if needed, and none wraps onto a second line

#### Scenario: Active filter count and clear

- **GIVEN** the user has searched "ti", set the Imperial alliance filter and selected the Need to level quick filter, with sort Rank and the Roster layout
- **WHEN** they look at the toolbar
- **THEN** the Filters button reports 1 active filter, and the toolbar's Clear filters empties the search, removes the alliance filter and the quick filter, lists every unit again, and keeps sort Rank and the Roster layout

#### Scenario: Quick filter chips are single-select

- **GIVEN** the Can ascend chip is selected
- **WHEN** the user selects the Need to level chip, then selects it again
- **THEN** first only Need to level is selected, then no quick filter is selected

#### Scenario: Desktop toolbar

- **GIVEN** a desktop viewport and no active standalone filter
- **WHEN** the page renders and the user then activates the Filters control
- **THEN** search and Filters lead the toolbar row, Layout, Group by and Sort sit at its right end, Owned only leads the chip row, and activating Filters opens the standalone filters in a dialog whose Done closes it

#### Scenario: Mobile toolbar

- **GIVEN** a mobile viewport at 420px
- **WHEN** the user activates the Filters control, sets a rarity filter and selects Done, then taps View
- **THEN** a bottom sheet with the standalone filters opens, Done closes it, the list shows only units of that rarity, the Filters control shows 1 active filter, the View sheet holds Layout, Group by and Sort, and the page does not scroll horizontally

### Requirement: Collection standalone filters narrow the list

The Filters control SHALL offer these standalone filters; every set filter SHALL apply together with the others, with the search and with the quick filter (a unit is listed only when it matches all of them):

- **Name search:** a unit matches when its localized name or its catalog (English) name contains the search text, ignoring case and diacritics; surrounding whitespace is ignored and empty text matches every unit.
- **Alliance:** one of the game's alliances, or any.
- **Faction:** any number of factions, each shown with its icon; a unit matches when its faction is one of them.
- **Rarity:** any number of rarities; an owned unit matches on its current rarity, an unowned character on the rarity it starts at, and an unowned Machine of War (which has no starting rarity in the catalog) never matches while this filter is set.
- **Rank range:** a lowest and a highest rank (inclusive, either end optional); only owned characters can match while it is set. A range whose lowest rank is above its highest is read with its ends swapped.
- **Stars range:** a lowest and a highest progression step (rarity and stars, inclusive, either end optional); only owned units, characters and Machines of War, can match while it is set. A range set backwards is read with its ends swapped.
- **Ability level ranges:** two ranges, one for each of a unit's two abilities: the first is a character's active ability and a Machine of War's primary, the second a character's passive and a Machine of War's secondary. Each takes a lowest and a highest level from 1 to 60 (inclusive, either end optional); only owned units, characters and Machines of War, can match while one is set, and a unit must be inside every range set. A range set backwards is read with its ends swapped. Each range is labelled for both unit kinds ("Active / primary ability level", "Passive / secondary ability level"), and for one kind only while the Unit type filter or the list is of that kind ("Active ability level" for characters, "Primary ability level" for Machines of War).
- **Goals:** units with goals, units without goals, or any. A character or Machine of War has goals when the player has at least one active or paused goal for it, whether the player owns it or not; completed and archived goals do not count, so a unit with only those is listed without goals. It is offered once the signed-in player's goals have been read, so it is left out signed out and when they could not be read.
- **Unit kind:** characters, Machines of War, or all.
- **Summons:** no summons, optional summons, conditional summons, forced summons, or any. A unit, character or Machine of War, matches when its catalog `summons` equals the picked value: `optional` when only an active ability summons, `conditional` when a passive summons only while the player keeps up a condition they can avoid (Tan Gi'da's active switched on, Vynn repairing), `forced` when a passive ability summons on its own. It sits in the Abilities section but, unlike the combat filters below, also applies to Machines of War.
- **Ability role, Ability target and Ability attack:** each one value or any. Role is damage, support or utility; target is no target, single target or area (AoE); attack is melee or ranged. They read the catalog's hand-curated `abilities` (each active and passive, or a Machine of War's primary and secondary, with its roles, its target and whether it is a melee or ranged attack). A unit, character or Machine of War, matches when one of its abilities carries every set value, so damage with area finds a unit with an AoE damage ability, not one whose damage ability is single target and whose other ability is AoE. They sit in the Abilities section and, like Summons, also apply to Machines of War.

There is no Ownership filter: hiding unowned units is the toolbar's Owned only chip, a display setting (see "Owned only shows or hides units the player does not own"), and listing only unowned units is not offered.

The Filters control SHALL also offer these combat filters, ported from V1's characters page. They read only the catalog, so they apply to owned and unowned characters alike and work without a roster. A Machine of War, which has none of these properties, SHALL NOT match while any of them is set. Each control offers only the values that occur in the catalog.

- **Attack type:** melee or ranged, or any. Melee matches a character with no ranged attack; ranged matches a character with one.
- **Hits:** a lowest and a highest number of hits per attack (inclusive, either end optional). With attack type melee the melee hit count must be in range; with ranged, the ranged hit count; with neither, either count.
- **Movement:** one movement value; a character matches when its movement equals it.
- **Range:** a lowest and a highest attack range (inclusive, either end optional); a character with no ranged attack never matches while it is set.
- **Damage types:** any number of damage types, each shown with its icon; a character matches when every picked type is among the damage types of its melee attack, ranged attack, active ability and passive ability.
- **Traits:** any number of traits, each shown with its icon; a character matches when it has every picked trait. Mechanical is also met by Living Metal, as in V1.
- **Shard source:** any number of shard sources (the campaign types Standard, Elite, Mirror, Elite Mirror and Extremis, and "not in a campaign"); a character matches when its shards drop in at least one picked campaign type, or, for "not in a campaign", when they drop in none.

Assumption: a character's damage types come from the catalog's melee and ranged damage and its ability damage lists. Some characters' ability damage is not in the served data yet, so for them only attack damage counts.

#### Scenario: Search by localized name

- **GIVEN** the UI language is German and the user types the German name of a character in any letter case
- **WHEN** the list updates
- **THEN** that character is listed and units whose localized and catalog names do not contain the text are not

#### Scenario: Filters combine

- **GIVEN** the Imperial alliance filter, the Legendary rarity filter and the Machines of War kind filter are set
- **WHEN** the list updates
- **THEN** only Imperial Machines of War the player owns at Legendary are listed, because unowned Machines of War have no starting rarity

#### Scenario: Rank range

- **GIVEN** the rank range is Gold 1 to Diamond 3
- **WHEN** the list updates
- **THEN** only owned characters at a rank from Gold 1 through Diamond 3 are listed; no Machine of War and no unowned unit is listed

#### Scenario: Rank range set backwards

- **GIVEN** the lowest rank is set to Diamond 3 and the highest to Gold 1
- **WHEN** the list updates
- **THEN** the same characters are listed as for Gold 1 to Diamond 3, and the two selects show Gold 1 to Diamond 3

#### Scenario: Ability level range

- **GIVEN** owned characters with active ability levels 35, 1 and 36, an owned Machine of War with primary ability level 30, and unowned units
- **WHEN** the first ability level range is set to 1 to 35
- **THEN** the characters at 35 and 1 and the Machine of War are listed; the character at 36 and every unowned unit are not

#### Scenario: Both ability level ranges together

- **GIVEN** an owned character at active 35 and passive 50, and an owned character at active 35 and passive 20
- **WHEN** the first range is set to at most 35 and the second to at least 45
- **THEN** only the first character is listed

#### Scenario: Hits with an attack type

- **GIVEN** two characters: A with 4 melee hits and no ranged attack, B with 1 melee hit and 3 ranged hits
- **WHEN** hits is set to 3 to 4, first with no attack type, then with attack type ranged
- **THEN** first both are listed (A on melee hits, B on ranged hits), then only B

#### Scenario: Damage types and traits need every picked value

- **GIVEN** character A deals Bolter and Psychic damage and has Psyker and Flying, character B deals Bolter damage and has Psyker
- **WHEN** damage types Bolter and Psychic are picked, then cleared and traits Psyker and Flying are picked
- **THEN** only A is listed both times

#### Scenario: Mechanical matches Living Metal

- **GIVEN** a Necron character with the Living Metal trait and no Mechanical trait
- **WHEN** the Mechanical trait is picked
- **THEN** that character is listed

#### Scenario: Combat filters leave out Machines of War

- **GIVEN** the attack type filter is set to melee and the user is signed out
- **WHEN** the list updates
- **THEN** greyed-out characters without a ranged attack are listed and no Machine of War is

#### Scenario: Summons

- **GIVEN** Archimatos (`forced`), Tan Gi'da (`conditional`), Aleph-Null (`optional`), the Biovore (`optional`) and Marneus Calgar (`none`)
- **WHEN** the user picks forced summons, then conditional summons, then optional summons, then no summons
- **THEN** first only Archimatos is listed, then Tan Gi'da, then Aleph-Null and the Biovore, then Marneus Calgar

#### Scenario: Ability tags on one ability

- **GIVEN** Marneus Calgar's active deals area damage, Titus's active deals single-target damage and his passive has no target, and the Galatian's secondary deals area damage
- **WHEN** the user picks Ability role damage with Ability target area, then instead Ability role damage with Ability target no target
- **THEN** first Marneus Calgar and the Galatian are listed and Titus is not, then none of them is

#### Scenario: Shard source

- **GIVEN** character A's shards drop in Elite and Mirror battles, character B's in no campaign
- **WHEN** the user picks Mirror, then instead picks "not in a campaign"
- **THEN** first A is listed and B is not, then B is listed and A is not

#### Scenario: Faction with no match is hidden

- **GIVEN** the search matches only Ultramarines units
- **WHEN** the list updates
- **THEN** only the Ultramarines faction group is shown, and its header count shows owned out of the matching Ultramarines units

#### Scenario: No unit matches

- **GIVEN** the filters match no unit
- **WHEN** the list updates
- **THEN** the page shows an empty state saying no unit matches the filters, with a Clear filters action, instead of a blank area; the summary is not shown

#### Scenario: Units with and without goals

- **GIVEN** a synced player with an active Rank goal for Titus, a paused Unlock goal for a character they do not own, and only a completed goal for Calgar
- **WHEN** they set Goals to With goals in Filters, then to Without goals
- **THEN** first Titus and the unowned character are listed and Calgar is not, then Calgar and every other unit but those two are listed, and the Filters button reports 1 active filter both times

#### Scenario: Goals with a quick filter

- **GIVEN** Goals is set to With goals
- **WHEN** the user selects the Need to ascend quick filter
- **THEN** only the units with goals that need to ascend are listed

### Requirement: Collection toolbar state lives in the URL and the sort is remembered

The search text, every standalone filter and the sort SHALL be held in the page URL's query parameters, so that reload, Back and a shared link restore them.

- A value equal to its default (empty search, unset filter) SHALL NOT appear in the URL.
- Changing them SHALL replace the current history entry rather than add one.

Invalid query values SHALL be handled as follows:

- An invalid value SHALL be dropped from the URL and treated as unset. This covers an unknown faction, rarity, rank, progression step, kind, summon type, ability role, ability target, ability attack, damage type, trait, shard source or sort, and a number the catalog does not offer.
- In a list of factions, rarities, damage types, traits or shard sources, only the unknown items SHALL be dropped, and the valid ones SHALL still apply.
- A range set backwards SHALL be rewritten in the URL with its ends swapped.

The search SHALL update the URL once typing pauses, without delaying or dropping typed characters.

The sort the user last selected SHALL also be remembered in this browser and SHALL apply when the URL carries no sort. The default sort, Rarity, applies when neither does.

The view is held and remembered the same way (see "Collection view is remembered").

The quick filter SHALL be remembered per device (in this browser's storage) instead of the URL: selecting or clearing a chip, or Clear filters, SHALL NOT change the URL, and opening `/my-game/collection` again on the same device shows the last quick filter chosen there. The URL SHALL NOT carry the quick filter, and an unknown stored value is treated as none.

Search and filters SHALL NOT be remembered beyond the URL: opening `/my-game/collection` without query parameters shows every unit that matches the remembered quick filter (every unit when none is remembered).

Goals SHALL be held as `goals=with` or `goals=without`; any other value SHALL be dropped. While the player's goals load, a list opened with it SHALL show its loading state; when they are not available (signed out, offline before they were read, or the read failed) the value SHALL stay in the URL without narrowing the list.

Owned only SHALL be held as `owned=owned`. Unlike the sort, layout and grouping, it SHALL NOT be remembered in the browser: it applies only while the URL carries it.

#### Scenario: Reload keeps the view

- **GIVEN** the user has set the Xenos alliance filter, the Can ascend quick filter and sort Shards
- **WHEN** they reload the page
- **THEN** the same filter, quick filter and sort are applied; the quick filter comes from this device, not the URL

#### Scenario: Remembered sort on a fresh visit

- **GIVEN** the user last selected sort Rank and the Need to level quick filter, and later opens `/my-game/collection` from the navigation, with no query parameters
- **WHEN** the page renders
- **THEN** sort Rank and the Need to level quick filter are applied and no other filter is active

#### Scenario: Invalid value in the URL

- **GIVEN** the URL carries an unknown kind value
- **WHEN** the page renders
- **THEN** that value is removed from the URL and no kind filter is applied

#### Scenario: Unknown faction in a shared link

- **GIVEN** the URL's faction list carries two known factions and one unknown faction id
- **WHEN** the page renders
- **THEN** the unknown id is removed from the URL and the two known factions still apply

#### Scenario: Hidden unowned units in a shared link

- **GIVEN** a signed-in user with a synced roster opens a link carrying `owned=owned`
- **WHEN** the page renders
- **THEN** only owned units are listed and Owned only is on

#### Scenario: Goals filter in a link opened signed out

- **GIVEN** a signed-out visitor opens a link carrying `goals=with`
- **WHEN** the page renders
- **THEN** every unit is listed, Filters does not offer Goals, and the URL still carries `goals=with`
