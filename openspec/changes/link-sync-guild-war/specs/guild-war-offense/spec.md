## ADDED Requirements

### Requirement: Auto mode on a PC with Link

On Windows with the Link flag on, Offense SHALL offer an Auto switch in its toolbar, saved per device and off by default. Turning it on SHALL open the Link dialog, and closing the dialog SHALL sync again and return focus to the switch. In Auto the page SHALL show in one line under the toolbar when the war was last confirmed from the game (the later of its last write and the last sync that found it unchanged). A game file over 30 minutes old SHALL get a hint to open the game.

#### Scenario: Link not running

- **WHEN** Auto is on and Link is not running
- **THEN** the page says to log attacks by hand until it is, works as Manual, and Auto stays saved

### Requirement: Auto's quiet sync

In Auto the page SHALL sync quietly on open, when the tab comes back to the front (at most once a minute) and on Sync now. A quiet sync SHALL send only the Guild War section, and SHALL wait for the synced in-game name before its first run: a file of another account SHALL NOT be sent. Its result SHALL come from the war: no live war in the file, and a war that couldn't be read (format changed, no season), SHALL each be named. While a sync runs, the last result SHALL stay.

#### Scenario: Name still loading

- **WHEN** Auto opens before the synced in-game name is read, and the file is another account's
- **THEN** the quiet sync waits for the name, then sends nothing

### Requirement: A synced war is read-only where it comes from the game

For a war synced from the game whose end (the game's) has not passed, in Auto and on a device without Link, the battlefield level SHALL be read-only, Start new war SHALL be hidden, every used token not won SHALL count as lost (on Offense and in History), and the number of used tokens without an attack in the log SHALL be shown. A war with no such sync, or one past its end, SHALL work as Manual. Attacks a sync logged SHALL be marked "From game".

#### Scenario: More tokens than logged attacks

- **WHEN** a synced war has 3 tokens used and one won attack
- **THEN** the summary shows 1 won · 2 lost and "2 attacks not in the log", and History shows the same

#### Scenario: The game's war has ended

- **WHEN** a synced war's end has passed and no sync has ended it
- **THEN** the page works as Manual, with Start new war

### Requirement: A synced war still logs by hand

In a synced war, logging and editing attacks by hand SHALL stay available at the game's level. Only the units and tokens of logged attacks SHALL block logging; other units the game used SHALL show as used but stay pickable, so attacks the log lacks can be added. A synced attack with no lineup SHALL save without a character.

#### Scenario: Adding a loss the log lacks

- **WHEN** a synced war lists a unit as used by an attack the log lacks
- **THEN** the unit shows "Used in the game" and can be picked for a new attack at the game's level

### Requirement: War map and My defense

When this device keeps the war map of the current war, Offense SHALL show both front lines: each zone with its beaten slots and a "You" badge on zones the player defends, hidden enemy zones as not revealed, and and the slots of a picked zone. A My defense block SHALL list the halves the player defends. When the player was not found in the file, a warning SHALL say that My defense and wins can't be read, and what to do.

#### Scenario: Picking an enemy zone

- **WHEN** the player picks an enemy zone with a slot they beat
- **THEN** the zone's slots show, that slot marked "Beaten by you"

### Requirement: A picked zone's details

A picked zone SHALL stay open across syncs, and SHALL show its buffs with their icons and what they do, and each defender's half under its own label with every slot's lineup and state.

#### Scenario: A sync while a zone is open

- **WHEN** a sync brings a new file while the player has an enemy zone open
- **THEN** the zone stays open, showing the new file's slots

### Requirement: This war's map

When the war map holds the board of the attacked zone, and the season's pool has it, the attack's map picker SHALL mark that board "This war's map" (in its accessible name too) and offer one tap to pick it. The game sets a board per copy of a zone kind, so the board SHALL come from the attacked cell; without a cell, only when every copy of the kind has the same board.

#### Scenario: Picking this war's map

- **WHEN** a player logging an Armoury attack taps "Use this war's map"
- **THEN** the attack's map is the Armoury's board from the file

#### Scenario: A zone with several copies

- **WHEN** a player edits a win on the second Frontline copy, at its cell
- **THEN** the map picker marks that copy's board, not the first copy's
