## MODIFIED Requirements

### Requirement: The detail view lists where the selected variation is encountered

For the selected variation the page SHALL show an **Encountered in** section built from the
`npc-encounters` records whose `npcId` is that variation's id. Records SHALL be grouped by `source`
in this order: Campaign, Campaign Event, Legendary Event, Quest Event, Incursion, Guild Raid, Survival,
Onslaught. Each source SHALL show its localized label once, followed by one row per record in served
order. Changing the variation SHALL replace the section's content. Changing the level SHALL NOT change it.

Each row SHALL show:

1. **The group name**, resolved from `groupId`:

   | Source                       | Name                                                          |
   | ---------------------------- | ------------------------------------------------------------- |
   | Campaign, Campaign Event     | the campaign's display name                                   |
   | Legendary Event, Quest Event | the featured character's localized name                       |
   | Incursion                    | the Machine of War's localized name                           |
   | Guild Raid                   | the raid boss / prime label                                   |
   | Survival                     | the localized season label, falling back to the raw `groupId` |
   | Onslaught                    | the source label                                              |

2. **The location**, formatted from the record's battles. Consecutive numbers SHALL collapse into ranges
   (`3, 7, 12–14`):

   | Source          | Location                                                                                                                                                                            |
   | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Campaign        | battle numbers, with challenge battles marked                                                                                                                                       |
   | Campaign Event  | battle numbers per track (Standard, Extremis), challenge battles marked                                                                                                             |
   | Legendary Event | battle numbers per track (Alpha, Beta, Gamma)                                                                                                                                       |
   | Quest Event     | battle numbers                                                                                                                                                                      |
   | Incursion       | battles per tier, tiers named by rarity as the Incursions page names them ("Common 1 – Uncommon 2"), falling back to the 1-based tier while the `incursions` dataset is unavailable |
   | Guild Raid      | "Boss" or "Prime" when the NPC is the unit itself, otherwise "Alongside" the named boss                                                                                             |
   | Survival        | the rounds it spawns in                                                                                                                                                             |
   | Onslaught       | the tiers, worded as "can appear in"                                                                                                                                                |

3. **A timing status**:
   - Campaign, Onslaught: "Always available".
   - Campaign Event, Guild Raid, Survival: "Rotating", with no date (no schedule identifies them).
   - Legendary Event, Quest Event, Incursion: from the `events-calendar` dataset. The matching entries
     are those whose `definitionId` is `legendary-event`, `quest` or `incursion` respectively; for
     `legendary-event` and `quest` the entry's `parameters.featuredCharacterId` must also equal `groupId`.
     Every `incursion` entry matches every Incursion group: an Incursion window opens every Machine of
     War's Incursion (the rule the Incursions page uses), and `featuredMowId` only marks a debut. The
     status is "Running now" when an entry has
     `startUtc <= now < endUtc`. Otherwise it is "Next run" with the date of the earliest
     `startUtc > now`. With no match it is "No scheduled run". While the calendar is loading, absent
     or failed, no timing status is shown and the row is otherwise unchanged.

4. **A link** to the planner page where one exists: Campaign to its Library campaign page
   `/library/campaigns/{groupId}`, Campaign Event to its Library campaign page on the tier the NPC fights in
   (`/library/campaigns/{groupId}-standard`, or `-extremis` when it fights only in Extremis), Legendary Event to `/legendary-events/{groupId}`, Incursion to
   `/my-game/incursions/{groupId}`, Guild Raid to `/library/raid-bosses/{groupId}`, Onslaught to
   `/my-game/onslaught`. A Campaign or Campaign Event row SHALL link only when the Campaigns Library can name that
   campaign, since its page would otherwise return to the list. Quest Event and Survival rows SHALL NOT link: no page lists a past or future quest
   or a Survival season. A link to a sign-in-protected page SHALL follow that route's existing sign-in behavior.

5. **An expandable list of its locations**. Opening a row SHALL list its places, one per battle (Campaign,
   Campaign Event, Legendary Event, Quest Event), per round (Survival) or per tier (Onslaught). An Incursion
   SHALL list its tiers, named and coloured by rarity, and Campaign Event and Legendary Event rows SHALL list
   their tracks. Each of these groups SHALL name its battles and open to them, and a row with one group SHALL
   open it at once. Opening a place SHALL show every NPC the data records at that place, one chip per NPC
   and level, with its portrait, localized name, level and how many of it fight at that level: "×N", or
   "up to N" for Onslaught, whose tiers draw from a pool of waves. A Guild Raid names no level or number, so
   its NPCs show neither. Every chip SHALL open that variation at that level, when the Library lists it,
   including the selected variation's. A level the data cannot place SHALL open the variation at its default level. The selected variation SHALL be marked and the others SHALL link to their
   NPC Library page when the Library lists them. A group with a single place, as every Guild Raid group
   is, SHALL open straight to its NPCs. A long list of places SHALL scroll inside the row. Rows SHALL start
   closed, and opening one SHALL NOT navigate.

Assumptions:

- An Onslaught tier draws its waves from a weighted pool, so an Onslaught row means the NPC _can_
  appear there, not that it always does.
- The data covers what the current game build configures. Older Quest Events, Survival seasons and
  Legendary Events may be missing, so "no recorded encounters" does not mean "never encountered".

#### Scenario: Encounters grouped by source in fixed order

- **GIVEN** the selected variation has records for `onslaught`, `campaign` and `legendaryEvent`
- **WHEN** the detail renders
- **THEN** the section lists Campaign, then Legendary Event, then Onslaught, each label shown once

#### Scenario: Legendary Event row with tracks and a next run

- **GIVEN** the selected variation has a `legendaryEvent` record for `astarLysander` with battles alpha 1,
  alpha 2, alpha 3 and beta 7, and the calendar has a `legendary-event` entry with
  `featuredCharacterId` `astarLysander` starting after now
- **WHEN** the detail renders
- **THEN** the row shows Lysander's localized name, "Alpha 1–3 · Beta 7", "Next run" with that entry's
  start date, and links to `/legendary-events/astarLysander`

#### Scenario: Quest Event with no scheduled run

- **GIVEN** a `questEvent` record for `astarCyrus` and no calendar `quest` entry for `astarCyrus`
- **WHEN** the detail renders
- **THEN** the row shows "No scheduled run" and is not a link

#### Scenario: Incursion running without a featured MoW

- **GIVEN** an `incursion` record for `tyranBiovore` and a calendar `incursion` entry running now whose
  parameters name no `featuredMowId`
- **WHEN** the detail renders
- **THEN** the row shows "Running now"

#### Scenario: Guild raid field unit

- **GIVEN** a `guildRaid` record with `groupId` `GuildBoss1Boss1TyranTervigonLeviathan` and a battle with
  `role` `enemy`
- **WHEN** the detail renders
- **THEN** the row reads as appearing alongside that boss's label, shows "Rotating", and links to
  `/library/raid-bosses/GuildBoss1Boss1TyranTervigonLeviathan`

#### Scenario: Onslaught tiers as a range

- **GIVEN** an `onslaught` record with battles for tiers 1 to 21
- **WHEN** the detail renders
- **THEN** the row reads "Can appear in tiers 1–21" and "Always available"

#### Scenario: No recorded encounters

- **GIVEN** `npc-encounters` is present and has no record for the selected variation
- **WHEN** the detail renders
- **THEN** the section says no encounters are recorded for this variation and notes that past or
  rotating content may be missing; it does not say the NPC cannot be encountered

#### Scenario: Calendar unavailable

- **GIVEN** the `events-calendar` dataset failed to load
- **WHEN** a `legendaryEvent` row renders
- **THEN** it shows its name, location and link, and no timing status

#### Scenario: A battle lists everyone fought there

- **GIVEN** the selected variation and another NPC both have a `campaign` record for `campaign1` naming
  battle `I03`
- **WHEN** the user opens the row and then "Battle 3"
- **THEN** both NPCs are listed with their counts, the selected variation marked and the other linking to
  its Library page

#### Scenario: An Incursion nests battles under tiers

- **GIVEN** the selected variation fights in battles 1 and 2 of an Incursion's first tier
- **WHEN** the user opens the row
- **THEN** it lists that tier by rarity name with "Battles 1–2", opening the tier lists the battles, and
  opening a battle shows its NPCs

#### Scenario: An event nests battles under tracks

- **GIVEN** the selected variation fights in Alpha and Beta battles of a Legendary Event
- **WHEN** the user opens the row
- **THEN** it lists Alpha and Beta, each with its battles and opening to them

#### Scenario: A lone group opens at once

- **GIVEN** the selected variation fights only in Alpha battles of a Legendary Event
- **WHEN** the user opens the row
- **THEN** the Alpha group is already open

#### Scenario: A battle opens an NPC at its level

- **GIVEN** the selected variation fights at two levels in battle `I03`
- **WHEN** the user opens that battle
- **THEN** it shows one chip per level, and choosing one sets the variation and the NPC level to that
  chip's, with the battle still open

#### Scenario: An Onslaught count reads as a ceiling

- **GIVEN** the selected variation has an `onslaught` battle with `tier` 2 and `count` 5
- **WHEN** the user opens the row and then "Tier 2"
- **THEN** the NPC shows "up to 5"

#### Scenario: A Guild Raid row opens straight to its NPCs

- **GIVEN** the selected variation has a `guildRaid` record
- **WHEN** the user opens the row
- **THEN** the NPCs of that group are listed with no intermediate location to open and no counts

#### Scenario: Rows stack on mobile

- **WHEN** the section renders below 768px
- **THEN** each row stacks its name, location and timing vertically without horizontal scrolling
