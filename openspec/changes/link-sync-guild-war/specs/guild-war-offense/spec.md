## ADDED Requirements

### Requirement: Auto mode on a PC with Link

On Windows with the Link flag on, Offense SHALL offer an Auto switch, saved per device and off by default. Turning it on SHALL open the Link dialog. In Auto the page SHALL sync quietly on open, when the tab comes back to the front (at most once a minute) and on Sync now, and show when the war last synced. A file of another account SHALL NOT be sent. A game file over 30 minutes old SHALL get a hint to open the game.

#### Scenario: Link not running

- **WHEN** Auto is on and Link is not running
- **THEN** the page says so and works as Manual, and Auto stays saved

### Requirement: A synced war is read-only where it comes from the game

In Auto, and on a device without Link for a war synced on the PC, the battlefield level SHALL be read-only, Start new war SHALL be hidden, every used token not won SHALL count as lost, and the number of used tokens without an attack in the log SHALL be shown. Attacks a sync logged SHALL be marked "From game", and one with no lineup SHALL save without a character. Logging and editing attacks by hand SHALL stay available.

#### Scenario: More tokens than logged attacks

- **WHEN** a synced war has 3 tokens used and one won attack
- **THEN** the summary shows 1 won · 2 lost and "2 attacks not in the log"

### Requirement: War map and My defense

When this device keeps the war map of the current war, Offense SHALL show both front lines: each zone with its beaten slots, hidden enemy zones as not revealed, and for a picked zone its buffs and every slot's lineup and state. A My defense block SHALL list the halves the player defends. When the player was not found in the file, the page SHALL say that My defense and wins can't be read.

#### Scenario: Picking an enemy zone

- **WHEN** the player picks an enemy zone with a slot they beat
- **THEN** the zone's slots show, that slot marked "Beaten by you"

### Requirement: This war's map

When the war map holds the board of the attacked zone, the attack's map picker SHALL mark that board "This war's map" and offer one tap to pick it.

#### Scenario: Picking this war's map

- **WHEN** a player logging an Armoury attack taps "Use this war's map"
- **THEN** the attack's map is the Armoury's board from the file
