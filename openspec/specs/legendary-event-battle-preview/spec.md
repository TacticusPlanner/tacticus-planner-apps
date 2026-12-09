# legendary-event-battle-preview Specification

## Purpose

Lets a player preview any battle of a Legendary Event lane before playing it: its map, its waves round by round, and every enemy with its level and stats, ported from V1's LE Battles tab into V2's battle info dialog.

## Requirements

### Requirement: A token's battle opens the battle info dialog

On the event page, each Token plan row's battle, the Next token card's battle and each of its tokens up next SHALL be a button (accessible name "Battle info: <lane> battle <N>") that opens a **battle info** dialog titled "<lane> · Battle <N>", showing that battle's header, map and waves (the requirements below), read from the served `lre-battles` dataset in the order of the lane's catalog `battleIds`: a skeleton while it loads, the error with Retry when it failed, and the empty-state line when the lane has no battle data. It SHALL be a centred dialog at or above 768px and a bottom sheet below. Its footer SHALL carry **Previous** and **Next** buttons that show the lane's battle before or after (disabled at the lane's first and last battle) on both forms, and on mobile a **Close** button between them. The Teams tab's battle count of a lane ("18 battles") SHALL open the same dialog at the lane's first battle that isn't fully cleared (the last battle when all are). Elsewhere (the plan wizard) a token's battle stays plain text. No tab of the event page SHALL render a Battles section of its own: the dialog is the one place a battle is previewed.

#### Scenario: Stepping through battles

- **GIVEN** the dialog shows Alpha battle 1
- **WHEN** the user presses Next
- **THEN** it shows Alpha battle 2, and Previous is enabled

#### Scenario: Battle count on Teams

- **GIVEN** Alpha battles 1–4 are fully cleared and battle 5 is not
- **WHEN** the user activates "18 battles" in Alpha's column
- **THEN** the dialog opens on "Alpha · Battle 5"

#### Scenario: Next token's battle

- **GIVEN** the next token is Alpha battle 2
- **WHEN** the user activates its battle
- **THEN** the dialog "Alpha · Battle 2" opens with battle 2's header, its map ("Map of Alpha battle 2") and its waves

### Requirement: The battle header shows power and enemy count

The preview SHALL open with the battle number, its served `power` as the enemy power, the total enemy count (the sum of `count` over every enemy of every wave), and the lane's kill points per battle ("32 kill points per battle"; omitted when unknown). Numbers SHALL be formatted for the UI language.

#### Scenario: Lysander Alpha battle 1

- **GIVEN** Lysander Alpha battle 1 has power 994 and six waves whose enemy counts are 7; 3 + 1; 3 + 2; 6; 4; 4 + 2
- **WHEN** it is selected
- **THEN** the header shows "Battle 1", enemy power "994", "32 enemies" (7 + 4 + 5 + 6 + 4 + 6 = 32) and "32 kill points per battle"

#### Scenario: Large power is formatted

- **WHEN** Lysander Alpha battle 18 (power 19836420) is selected with the UI in English
- **THEN** the enemy power reads "19,836,420"

### Requirement: Waves are listed in round order with their enemies

The preview SHALL list the battle's waves sorted by `round` ascending, numbered Wave 1 upward, each showing its round, its power and one tile per served enemy entry in served order. A tile SHALL show the NPC's portrait, localized name, a "×N" count when `count` is above 1 and its level. A wave with no enemies SHALL say so.

#### Scenario: First waves of Lysander Alpha battle 1

- **WHEN** Lysander Alpha battle 1 is selected
- **THEN** Wave 1 shows "Round 1", power 147 and one tile "Grot ×7"; Wave 2 shows "Round 3", power 132 and the tiles "Grot ×3" and "Ork Boy" with no count badge

#### Scenario: Empty wave

- **GIVEN** a served wave with an empty `enemies` list
- **WHEN** its battle is selected
- **THEN** the wave renders with its round and power and the text "No enemies in this wave"

### Requirement: An enemy's level is resolved from its served ladder index

An enemy's served `ladderIndex` SHALL be read as a 1-based index into the NPC's served stat ladder, not a star count: its stats are the row at that index minus 1 (row 0 for 0 or less). Its level SHALL show that row's rank icon, its rarity icon (resolved from the star index) and one star icon with the star count (the mythic wings at the top), as the collection's roster rows show stars; the NPC Library shows the same badge.

Assumptions:

- Served `ladderIndex` is V1's `"{npcId}:{N}"` index (values reach 56).
- The served ladder is in V1's `NpcService` order.

#### Scenario: Grot in Lysander Alpha battle 1, wave 1

- **GIVEN** the served enemy `{ id: "orksNpc1Grot", ladderIndex: 4, count: 7 }` and Grot's served ladder whose row 3 is rank 2, stars 1, health 69, damage 35, armour 0
- **WHEN** the tile renders
- **THEN** index 4 reads row 4 − 1 = 3, and the tile shows rank Stone III with 1 star, and the enemy detail shows health 69, damage 35 and armour 0

#### Scenario: Same unit at another index

- **GIVEN** the served enemy `{ id: "orksNpc1Grot", ladderIndex: 5, count: 3 }` in Wave 2
- **WHEN** the tile renders
- **THEN** it reads row 4 (rank 3, stars 1) and shows Iron I, the Common rarity icon and one star icon with "1"

### Requirement: Unresolved enemies still show

An enemy whose id is not in the served `npcs` dataset, or whose index is past the end of its ladder, SHALL still render a tile with its count, the localized name when the id is known (else the raw id), an initials portrait fallback when no portrait resolves, and the label "Level unknown". It SHALL show no stats and no Library link, and SHALL NOT break the rest of the wave.

#### Scenario: Boss index past the ladder

- **GIVEN** Lysander Beta battle 13's third-round wave serves `{ id: "templBossHelbrecht", ladderIndex: 3, count: 1 }` and Helbrecht's served ladder has 2 rows
- **WHEN** the battle is selected
- **THEN** the wave shows the Initiate and Pyreblaster tiles with their levels and a "Helbrecht" tile labelled "Level unknown", and opening it shows no stats

### Requirement: Tapping an enemy shows its details at that level

Activating an enemy tile SHALL open its details: on desktop in a popover anchored to the tile, on mobile in a bottom sheet. The details SHALL show the portrait, localized name, faction, level, health, damage, armour, melee and ranged attacks and the localized traits of the resolved row. When the NPC is listed in the Library, a link SHALL open its Library page at that variation and level.

#### Scenario: Desktop popover

- **WHEN** at or above 768px the user clicks the "Grot ×7" tile of Lysander Alpha battle 1
- **THEN** a popover shows Grot, Orks, Stone III with 1 star, health 69, damage 35, armour 0, its attacks and traits, and a link to `/library/npcs/grot?variation=orksNpc1Grot&level=3`

#### Scenario: Mobile sheet

- **WHEN** below 768px the user taps the same tile
- **THEN** a bottom sheet shows the same details and link, and closing it returns focus to the tile

#### Scenario: NPC not listed in the Library

- **GIVEN** an enemy whose variation the Library does not list (not `kind` `unit`, or every ladder row all zero)
- **WHEN** its details open
- **THEN** they show its stats and no Library link

### Requirement: The battle map is shown with an unavailable state

The preview SHALL show the battle's board with the shared board preview (`battle-board-preview`) for its served `mapId` and `spawnPointsSet`, with alt text naming the battle. On desktop the map SHALL sit beside the waves; on mobile it SHALL be always shown above the waves, centred, with no disclosure. When the board has no grid and no art, or no grid and its art fails to load, a "Map not available" placeholder SHALL take its place.

#### Scenario: Desktop map beside the waves

- **WHEN** at or above 768px Lysander Alpha battle 1 (map `LE1_26`) is selected
- **THEN** the `LE1_26` board is drawn with its grid and spawns beside the wave list, with alt text "Map of Alpha battle 1"

#### Scenario: Mobile map always shown

- **WHEN** below 768px the same battle is selected
- **THEN** the `LE1_26` board is drawn centred above the waves with no Map toggle

#### Scenario: Map with no image

- **GIVEN** Fabius Bile's Beta battle 2 serves map `C4_35`, which had no curated picture
- **WHEN** it is selected
- **THEN** the `C4_35` board is drawn from the shipped art, and the waves still render

### Requirement: Loading, failure and missing-data states are distinct

While the `lre-battles` read is pending the battle info dialog SHALL show a skeleton. If it fails it SHALL show an error alert with a Retry that re-runs the read. When the reads succeed but the lane has no served battles, it SHALL say "No battle data for this lane yet". While `npcs` is pending, tiles SHALL show the raw id and no level.

#### Scenario: Battles pending

- **WHEN** the `lre-battles` read has not settled
- **THEN** the battle info dialog shows a skeleton

#### Scenario: Battles failure

- **WHEN** the `lre-battles` read rejects
- **THEN** the dialog shows the error with Retry, and Retry re-issues the read while the page behind it keeps rendering

#### Scenario: Lane without battles

- **GIVEN** the catalog lists the event but `lre-battles` holds no battle for its Gamma lane
- **WHEN** the user opens a Gamma battle's battle info
- **THEN** the dialog shows "No battle data for this lane yet"

### Requirement: Battle preview copy is localized

All battle preview copy (headings, labels, counts, states, map alt text) SHALL be localized in en/de/es/fr. NPC names, factions and traits SHALL be localized by id as the NPC Library does.

#### Scenario: German UI

- **WHEN** the UI language is German and Lysander Alpha battle 1 is selected
- **THEN** the dialog title, wave labels, enemy count and map label render in German and the Grot tile shows Grot's German name
